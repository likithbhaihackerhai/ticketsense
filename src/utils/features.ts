import type {
  CleanedTicket,
  EngineeredRow,
  TfidfConfig,
  TfidfMatrixSummary,
  TfidfTerm,
} from '../types/ticket';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const PRIORITY_ORDINAL_MAP: Record<string, number> = {
  low: 0,
  medium: 1,
  high: 2,
  urgent: 3,
};

export function buildEngineeredFeatures(tickets: CleanedTicket[]): {
  rows: EngineeredRow[];
  channels: string[];
  categories: string[];
  categoryCodeMap: Record<string, number>;
} {
  const channels = Array.from(new Set(tickets.map((t) => String(t.channel || 'Unknown')))).sort();
  const categories = Array.from(new Set(tickets.map((t) => String(t.category || 'Unknown')))).sort();

  const categoryCodeMap: Record<string, number> = {};
  categories.forEach((cat, idx) => {
    categoryCodeMap[cat] = idx;
  });

  const rows: EngineeredRow[] = tickets.map((t) => {
    const rawCombined = t.raw_combined_text || '';
    const cleaned = t.cleaned_text || '';
    const textLength = cleaned.length;
    const wordCount = t.tokens.length;
    const charCount = cleaned.replace(/\s+/g, '').length;

    const questionCount = (rawCombined.match(/\?/g) || []).length;
    const exclamationCount = (rawCombined.match(/!/g) || []).length;
    const avgWordLength =
      wordCount > 0 ? t.tokens.reduce((s, w) => s + w.length, 0) / wordCount : 0;

    const d = t.createdDate;
    const hour = d ? d.getUTCHours() : 0;
    const dow = d ? d.getUTCDay() : 0;
    const isWeekend: 0 | 1 = dow === 0 || dow === 6 ? 1 : 0;
    const isBusinessHours: 0 | 1 = hour >= 8 && hour < 18 && !isWeekend ? 1 : 0;

    const ch = String(t.channel || 'Unknown');
    const channel_ohe: Record<string, 0 | 1> = {};
    channels.forEach((c) => {
      channel_ohe[c] = c === ch ? 1 : 0;
    });

    const pKey = String(t.priority || '').toLowerCase();
    const priority_ordinal = PRIORITY_ORDINAL_MAP[pKey] ?? -1;

    return {
      ticket_id: t.ticket_id,
      category: String(t.category || 'Unknown'),
      priority: String(t.priority || 'Unknown'),
      channel: ch,
      text_length: textLength,
      word_count: wordCount,
      char_count: charCount,
      question_count: questionCount,
      exclamation_count: exclamationCount,
      has_question: questionCount > 0 ? 1 : 0,
      has_exclamation: exclamationCount > 0 ? 1 : 0,
      has_negation: t.negations_preserved.length > 0 ? 1 : 0,
      avg_word_length: Number(avgWordLength.toFixed(2)),
      hour,
      day_of_week: dow,
      day_name: DAY_NAMES[dow] ?? 'N/A',
      is_weekend: isWeekend,
      is_business_hours: isBusinessHours,
      category_encoded: categoryCodeMap[String(t.category || 'Unknown')] ?? -1,
      priority_ordinal,
      channel_ohe,
    };
  });

  return { rows, channels, categories, categoryCodeMap };
}

export function extractNgrams(tokens: string[], ngramMax: 1 | 2): string[] {
  const out: string[] = [...tokens];
  if (ngramMax === 2) {
    for (let i = 0; i < tokens.length - 1; i++) {
      out.push(`${tokens[i]} ${tokens[i + 1]}`);
    }
  }
  return out;
}

export function computeTfidf(tickets: CleanedTicket[], config: TfidfConfig): TfidfMatrixSummary {
  const nDocs = tickets.length;
  if (nDocs === 0) {
    return { nDocs: 0, nFeatures: 0, nonZeroEntries: 0, sparsityPct: 100, topTerms: [], sampleVectors: [] };
  }

  const docTermCounts: Map<string, number>[] = [];
  const dfMap = new Map<string, number>();
  const totalCountMap = new Map<string, number>();

  tickets.forEach((t) => {
    const terms = extractNgrams(t.tokens, config.ngramMax);
    const counts = new Map<string, number>();
    terms.forEach((term) => {
      counts.set(term, (counts.get(term) ?? 0) + 1);
      totalCountMap.set(term, (totalCountMap.get(term) ?? 0) + 1);
    });
    counts.forEach((_, term) => {
      dfMap.set(term, (dfMap.get(term) ?? 0) + 1);
    });
    docTermCounts.push(counts);
  });

  // Filter by minDf and cap by maxFeatures (sorted by total frequency desc, like sklearn)
  const candidates: TfidfTerm[] = [];
  dfMap.forEach((df, term) => {
    if (df >= config.minDf) {
      // Smooth IDF matching scikit-learn default: ln((1 + n) / (1 + df)) + 1
      const idf = Math.log((1 + nDocs) / (1 + df)) + 1;
      candidates.push({
        term,
        df,
        idf,
        totalCount: totalCountMap.get(term) ?? 0,
      });
    }
  });

  candidates.sort((a, b) => b.totalCount - a.totalCount || b.df - a.df);
  const vocab = candidates.slice(0, config.maxFeatures);
  const vocabMap = new Map<string, TfidfTerm>();
  vocab.forEach((v) => vocabMap.set(v.term, v));

  let nonZeroEntries = 0;
  docTermCounts.forEach((counts) => {
    counts.forEach((_, term) => {
      if (vocabMap.has(term)) nonZeroEntries++;
    });
  });

  const nFeatures = vocab.length;
  const totalCells = nDocs * nFeatures;
  const sparsityPct = totalCells > 0 ? ((totalCells - nonZeroEntries) / totalCells) * 100 : 100;

  // Build normalized TF-IDF inspection vectors for the first 30 tickets (interactive picker)
  const sampleLimit = Math.min(30, tickets.length);
  const sampleVectors = tickets.slice(0, sampleLimit).map((t, idx) => {
    const counts = docTermCounts[idx];
    const weighted: { term: string; tf: number; idf: number; rawWeight: number }[] = [];
    counts.forEach((cnt, term) => {
      const info = vocabMap.get(term);
      if (info) {
        weighted.push({
          term,
          tf: cnt,
          idf: info.idf,
          rawWeight: cnt * info.idf,
        });
      }
    });
    const norm = Math.sqrt(weighted.reduce((s, w) => s + w.rawWeight ** 2, 0)) || 1;
    const terms = weighted
      .map((w) => ({
        term: w.term,
        tf: w.tf,
        idf: Number(w.idf.toFixed(3)),
        tfidf: Number((w.rawWeight / norm).toFixed(4)),
      }))
      .sort((a, b) => b.tfidf - a.tfidf)
      .slice(0, 12);

    return {
      ticket_id: t.ticket_id,
      category: String(t.category || 'Unknown'),
      priority: String(t.priority || 'Unknown'),
      cleaned_text: t.cleaned_text,
      terms,
    };
  });

  return {
    nDocs,
    nFeatures,
    nonZeroEntries,
    sparsityPct,
    topTerms: vocab.slice(0, 25),
    sampleVectors,
  };
}

export function getTopNgrams(
  tickets: CleanedTicket[],
  n: 1 | 2,
  limit = 15,
  categoryFilter?: string
): { term: string; count: number; pctTickets: number }[] {
  const subset =
    categoryFilter && categoryFilter !== 'ALL'
      ? tickets.filter((t) => String(t.category) === categoryFilter)
      : tickets;
  const freq = new Map<string, number>();
  const docFreq = new Map<string, number>();

  subset.forEach((t) => {
    const list =
      n === 1
        ? t.tokens
        : t.tokens.slice(0, -1).map((tok, i) => `${tok} ${t.tokens[i + 1]}`);
    const seen = new Set<string>();
    list.forEach((item) => {
      freq.set(item, (freq.get(item) ?? 0) + 1);
      if (!seen.has(item)) {
        seen.add(item);
        docFreq.set(item, (docFreq.get(item) ?? 0) + 1);
      }
    });
  });

  const denom = subset.length || 1;
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([term, count]) => ({
      term,
      count,
      pctTickets: Number((((docFreq.get(term) ?? 0) / denom) * 100).toFixed(1)),
    }));
}
