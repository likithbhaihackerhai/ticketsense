import type { CleanedTicket, CleaningConfig, CleaningStats, RawTicket } from '../types/ticket';

export const DEFAULT_CLEANING_CONFIG: CleaningConfig = {
  handleMissing: 'fill_placeholder',
  removeDuplicates: true,
  stripHtml: true,
  normalizeWhitespace: true,
  lowercase: true,
  stripPunctuation: true,
  keepUrgencyMarks: true,
  removeStopwords: true,
  preserveNegations: true,
};

export const NEGATION_WORDS = new Set([
  'no',
  'not',
  'never',
  'none',
  'neither',
  'nor',
  'nothing',
  'nowhere',
  'hardly',
  'cannot',
  "can't",
  'cant',
  "won't",
  'wont',
  "don't",
  'dont',
  "didn't",
  'didnt',
  "doesn't",
  'doesnt',
  "isn't",
  'isnt',
  "aren't",
  'arent',
  "wasn't",
  'wasnt',
  "weren't",
  'werent',
  "haven't",
  'havent',
  "hasn't",
  'hasnt',
  "hadn't",
  'hadnt',
  "couldn't",
  'couldnt',
  "shouldn't",
  'shouldnt',
  "wouldn't",
  'wouldnt',
]);

// Standard English stopwords (note: negations are intentionally tracked separately!)
export const BASE_STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'while', 'with', 'about', 'against', 'between',
  'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to', 'from', 'up', 'down',
  'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'then', 'once', 'here', 'there',
  'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other',
  'some', 'such', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'can', 'will', 'just',
  'should', 'now', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'having', 'at', 'by', 'for', 'of', 'as', 'that', 'this', 'these', 'those',
  'i', 'me', 'my', 'myself', 'we', 'our', 'ours', 'you', 'your', 'yours', 'he', 'him', 'his',
  'she', 'her', 'hers', 'it', 'its', 'they', 'them', 'their', 'what', 'which', 'who', 'whom',
  'please', 'thanks', 'thank', 'regards', 'hello', 'hi', 'dear', 'could', 'would', 'also', 'already',
  'still', 'even', 'since', 'yet', 'per', 'via',
]);

const HTML_TAG_REGEX = /<[^>]+>/g;

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

function hasHtmlMarkup(text: string): boolean {
  return /<[^>]+>|&(?:amp|lt|gt|quot|nbsp|#39|apos);/i.test(text);
}

export function cleanTextField(raw: string, config: CleaningConfig): string {
  let text = raw ?? '';
  if (config.stripHtml) {
    text = text.replace(HTML_TAG_REGEX, ' ');
    text = decodeEntities(text);
  }
  if (config.lowercase) {
    text = text.toLowerCase();
  }
  if (config.stripPunctuation) {
    if (config.keepUrgencyMarks) {
      // Keep letters, digits, whitespace, apostrophe inside contractions, ? and !
      text = text.replace(/[^a-zA-Z0-9\s'?!]/g, ' ');
    } else {
      text = text.replace(/[^a-zA-Z0-9\s']/g, ' ');
    }
    // Clean dangling standalone apostrophes
    text = text.replace(/(^|\s)'+|'+(\s|$)/g, ' ');
  }
  if (config.normalizeWhitespace) {
    text = text.replace(/\s+/g, ' ').trim();
  }
  return text;
}

export function tokenize(text: string): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter((t) => t.length >= 2);
}

export function runCleaningPipeline(
  rawTickets: RawTicket[],
  config: CleaningConfig
): { allAnalyzed: CleanedTicket[]; cleaned: CleanedTicket[]; stats: CleaningStats } {
  const seenKeys = new Set<string>();
  const allAnalyzed: CleanedTicket[] = [];
  const cleaned: CleanedTicket[] = [];

  let droppedDuplicates = 0;
  let droppedMissing = 0;
  let missingSubjectCount = 0;
  let missingDescriptionCount = 0;
  let htmlTagsRemoved = 0;
  let whitespaceFixedCount = 0;
  let rawTotalTokens = 0;
  let cleanedTotalTokens = 0;
  let negationTicketsCount = 0;
  let negationTokensPreserved = 0;

  rawTickets.forEach((row, idx) => {
    const rawSubj = String(row.subject ?? '');
    const rawDesc = String(row.description ?? '');
    const missingSubject = rawSubj.trim().length === 0;
    const missingDescription = rawDesc.trim().length === 0;

    if (missingSubject) missingSubjectCount++;
    if (missingDescription) missingDescriptionCount++;

    const hadHtml = hasHtmlMarkup(rawSubj) || hasHtmlMarkup(rawDesc);
    if (hadHtml && config.stripHtml) htmlTagsRemoved++;

    const rawCombined = `${rawSubj} ${rawDesc}`.trim();
    if (/\s{2,}/.test(rawSubj) || /\s{2,}/.test(rawDesc) || /^\s|\s$/.test(rawSubj) || /^\s|\s$/.test(rawDesc)) {
      whitespaceFixedCount++;
    }

    const subjForClean =
      missingSubject && config.handleMissing === 'fill_placeholder' ? 'no subject' : rawSubj;
    const descForClean =
      missingDescription && config.handleMissing === 'fill_placeholder' ? 'no description' : rawDesc;

    const cleanedSubj = cleanTextField(subjForClean, config);
    const cleanedDesc = cleanTextField(descForClean, config);
    const combinedCleaned = [cleanedSubj, cleanedDesc].filter(Boolean).join(' ').trim();

    // Exact duplicate check normalized on cleaned text (or raw lowercase if blank)
    const dedupKey = `${cleanedSubj}||${cleanedDesc}`.toLowerCase().replace(/[^a-z0-9|]/g, '');
    const isDuplicate = dedupKey.length > 4 && seenKeys.has(dedupKey);
    if (!isDuplicate && dedupKey.length > 4) {
      seenKeys.add(dedupKey);
    }

    const rawTokens = tokenize(rawCombined);
    rawTotalTokens += rawTokens.length;

    const baseTokens = tokenize(combinedCleaned);
    const negationsInTicket: string[] = [];
    const negationsWouldDrop: string[] = [];

    const filteredTokens = baseTokens.filter((tok) => {
      const isNeg = NEGATION_WORDS.has(tok);
      const isStop = BASE_STOPWORDS.has(tok);
      if (isNeg) {
        if (config.preserveNegations) {
          negationsInTicket.push(tok);
          return true;
        }
        if (config.removeStopwords) {
          negationsWouldDrop.push(tok);
          return false;
        }
        return true;
      }
      if (config.removeStopwords && isStop) {
        return false;
      }
      return true;
    });

    const parsedDate = row.created_at ? new Date(row.created_at) : null;
    const validDate = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null;

    const record: CleanedTicket = {
      ...row,
      rowIndex: idx,
      missingSubject,
      missingDescription,
      hadHtml,
      isDuplicate,
      cleaned_subject: cleanedSubj,
      cleaned_description: cleanedDesc,
      cleaned_text: combinedCleaned,
      raw_combined_text: rawCombined,
      tokens: filteredTokens,
      raw_tokens_count: rawTokens.length,
      negations_preserved: Array.from(new Set(negationsInTicket)),
      negations_would_drop: Array.from(new Set(negationsWouldDrop)),
      createdDate: validDate,
    };

    allAnalyzed.push(record);

    const dropForMissing = config.handleMissing === 'drop_rows' && (missingSubject || missingDescription);
    const dropForDup = config.removeDuplicates && isDuplicate;

    if (dropForMissing) {
      droppedMissing++;
      return;
    }
    if (dropForDup) {
      droppedDuplicates++;
      return;
    }

    cleanedTotalTokens += filteredTokens.length;
    if (negationsInTicket.length > 0) {
      negationTicketsCount++;
      negationTokensPreserved += negationsInTicket.length;
    }
    cleaned.push(record);
  });

  return {
    allAnalyzed,
    cleaned,
    stats: {
      rawRows: rawTickets.length,
      cleanedRows: cleaned.length,
      droppedDuplicates,
      droppedMissing,
      missingSubjectCount,
      missingDescriptionCount,
      htmlTagsRemoved,
      whitespaceFixedCount,
      rawTotalTokens,
      cleanedTotalTokens,
      negationTicketsCount,
      negationTokensPreserved,
    },
  };
}
