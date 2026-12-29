import JSZip from 'jszip';
import type {
  AnovaResult,
  ChiSquareResult,
  CleanedTicket,
  CleaningConfig,
  CleaningStats,
  ColumnAuditSpec,
  ColumnRole,
  EngineeredRow,
  GoodnessOfFitResult,
  RawTicket,
  TfidfConfig,
  TfidfMatrixSummary,
} from '../types/ticket';
import { formatPValue } from './statistics';

function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeTicketsCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const header = columns.map(escapeCsvCell).join(',');
  const lines = rows.map((r) => columns.map((c) => escapeCsvCell(r[c])).join(','));
  return [header, ...lines].join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

interface NbCell {
  cell_type: 'markdown' | 'code';
  metadata: Record<string, unknown>;
  source: string[];
  execution_count?: null;
  outputs?: [];
}

function mdCell(text: string): NbCell {
  return {
    cell_type: 'markdown',
    metadata: {},
    source: text.split('\n').map((l, i, arr) => (i < arr.length - 1 ? l + '\n' : l)),
  };
}

function codeCell(code: string): NbCell {
  return {
    cell_type: 'code',
    metadata: {},
    execution_count: null,
    outputs: [],
    source: code.split('\n').map((l, i, arr) => (i < arr.length - 1 ? l + '\n' : l)),
  };
}

function buildNotebookJson(cells: NbCell[]): string {
  return JSON.stringify(
    {
      cells,
      metadata: {
        kernelspec: {
          display_name: 'Python 3',
          language: 'python',
          name: 'python3',
        },
        language_info: {
          name: 'python',
          version: '3.11.0',
        },
      },
      nbformat: 4,
      nbformat_minor: 5,
    },
    null,
    2
  );
}

export interface DeliverableContext {
  sourceName: string;
  isSynthetic: boolean;
  rawTickets: RawTicket[];
  cleanedTickets: CleanedTicket[];
  cleaningConfig: CleaningConfig;
  cleaningStats: CleaningStats;
  columnSpecs: ColumnAuditSpec[];
  auditDecisions: Record<string, ColumnRole>;
  anovaResult: AnovaResult;
  chi2Result: ChiSquareResult;
  timeTestResult: GoodnessOfFitResult;
  tfidfConfig: TfidfConfig;
  tfidfSummary: TfidfMatrixSummary;
  engineeredRows: EngineeredRow[];
  channels: string[];
  categoryCounts: { name: string; count: number; pct: number }[];
}

export function generateNotebooks(ctx: DeliverableContext): Record<string, string> {
  const nb1 = buildNotebookJson([
    mdCell(
      `# 01 — Data Understanding\n\n**Project 11: Customer Support Ticket Intelligence & Automated Service Assistant (Level 1 — Foundations)**\n\nDataset: \`${ctx.sourceName}\` (${ctx.isSynthetic ? 'Synthetic anonymized dataset — zero real customer PII' : 'User-uploaded dataset'})\nRows: ${ctx.rawTickets.length} | Note: Level 1 focuses strictly on understanding, cleaning, EDA, statistics, and feature engineering. No final NLP model is trained here.`
    ),
    codeCell(
      `import pandas as pd\nimport numpy as np\n\ndf = pd.read_csv("../data/raw/support_tickets_raw.csv")\nprint("Shape:", df.shape)\ndf.info()\ndf.head(10)`
    ),
    mdCell(`## Check Missing Values, Duplicates & Class Counts`),
    codeCell(
      `print("\\n--- Missing Values ---")\nprint(df.isna().sum())\n\nprint("\\n--- Blank Subject / Description ---")\nprint("Blank subject:", (df['subject'].fillna('').str.strip() == '').sum())\nprint("Blank description:", (df['description'].fillna('').str.strip() == '').sum())\n\nprint("\\n--- Exact Duplicate Text Rows ---")\ndup_mask = df.duplicated(subset=['subject', 'description'], keep='first')\nprint("Duplicates:", dup_mask.sum())\n\nprint("\\n--- Category Counts ---")\nprint(df['category'].value_counts(dropna=False))\n\nprint("\\n--- Priority Counts ---")\nprint(df['priority'].value_counts(dropna=False))\n\nprint("\\n--- Channel Counts ---")\nprint(df['channel'].value_counts(dropna=False))`
    ),
    mdCell(`## Text Length & Timestamp Inspection`),
    codeCell(
      `df['raw_text_len'] = (df['subject'].fillna('') + ' ' + df['description'].fillna('')).str.strip().str.len()\nprint(df['raw_text_len'].describe(percentiles=[0.25, 0.5, 0.75, 0.95]))\n\ndf['created_at'] = pd.to_datetime(df['created_at'], errors='coerce', utc=True)\nprint("\\nInvalid timestamps:", df['created_at'].isna().sum())\nprint("Date range:", df['created_at'].min(), "to", df['created_at'].max())`
    ),
  ]);

  const nb2 = buildNotebookJson([
    mdCell(
      `# 02 — Text Cleaning\n\nApplies reproducible text preprocessing while preserving meaning (especially **negations** such as \`not\`, \`never\`, \`cannot\`, \`didn't\`).\n\nConfigured Pipeline:\n- Handle missing: \`${ctx.cleaningConfig.handleMissing}\`\n- Remove duplicates: \`${ctx.cleaningConfig.removeDuplicates}\`\n- Strip HTML: \`${ctx.cleaningConfig.stripHtml}\`\n- Lowercase: \`${ctx.cleaningConfig.lowercase}\`\n- Keep ? and ! marks: \`${ctx.cleaningConfig.keepUrgencyMarks}\`\n- Remove stopwords: \`${ctx.cleaningConfig.removeStopwords}\`\n- Preserve negations: \`${ctx.cleaningConfig.preserveNegations}\``
    ),
    codeCell(
      `import re\nimport html\nimport pandas as pd\n\ndf = pd.read_csv("../data/raw/support_tickets_raw.csv")\n\nNEGATION_WORDS = {\n    'no', 'not', 'never', 'none', 'neither', 'nor', 'nothing', 'hardly',\n    'cannot', "can't", "won't", "don't", "didn't", "doesn't", "isn't",\n    "aren't", "wasn't", "weren't", "haven't", "hasn't", "couldn't", "shouldn't"\n}\n\nBASE_STOPWORDS = {\n    'a','an','the','and','or','but','if','with','to','from','in','on','at','by','for','of',\n    'is','am','are','was','were','be','been','have','has','had','do','does','did',\n    'i','me','my','we','our','you','your','it','this','that','these','those','please','thanks'\n}\n\ndef clean_text(text: str) -> str:\n    if not isinstance(text, str):\n        return ""\n    text = re.sub(r"<[^>]+>", " ", text) if ${ctx.cleaningConfig.stripHtml ? 'True' : 'False'} else text\n    text = html.unescape(text)\n    if ${ctx.cleaningConfig.lowercase ? 'True' : 'False'}:\n        text = text.lower()\n    if ${ctx.cleaningConfig.stripPunctuation ? 'True' : 'False'}:\n        pattern = r"[^a-zA-Z0-9\\s'?!]" if ${ctx.cleaningConfig.keepUrgencyMarks ? 'True' : 'False'} else r"[^a-zA-Z0-9\\s']"\n        text = re.sub(pattern, " ", text)\n    if ${ctx.cleaningConfig.normalizeWhitespace ? 'True' : 'False'}:\n        text = re.sub(r"\\s+", " ", text).strip()\n    return text`
    ),
    codeCell(
      `# Missing text handling\n${
        ctx.cleaningConfig.handleMissing === 'fill_placeholder'
          ? `df['subject'] = df['subject'].fillna('').replace(r'^\\s*$', 'no subject', regex=True)\ndf['description'] = df['description'].fillna('').replace(r'^\\s*$', 'no description', regex=True)`
          : `df = df[(df['subject'].fillna('').str.strip() != '') & (df['description'].fillna('').str.strip() != '')].copy()`
      }\n\ndf['cleaned_subject'] = df['subject'].apply(clean_text)\ndf['cleaned_description'] = df['description'].apply(clean_text)\ndf['cleaned_text'] = (df['cleaned_subject'] + ' ' + df['cleaned_description']).str.strip()\n\n# Drop exact duplicates after cleaning\n${
        ctx.cleaningConfig.removeDuplicates
          ? `before = len(df)\ndf = df.drop_duplicates(subset=['cleaned_subject', 'cleaned_description'], keep='first').copy()\nprint(f"Dropped {before - len(df)} duplicate tickets.")`
          : `# Duplicate removal disabled in config`
      }\n\n# Negation-aware tokenization\ndef tokenize_clean(text: str):\n    tokens = [t.strip("'") for t in re.findall(r"[a-z0-9']+", text.lower()) if len(t.strip("'")) >= 2]\n    out = []\n    for t in tokens:\n        if t in NEGATION_WORDS and ${ctx.cleaningConfig.preserveNegations ? 'True' : 'False'}:\n            out.append(t)\n        elif ${ctx.cleaningConfig.removeStopwords ? 'True' : 'False'} and t in BASE_STOPWORDS:\n            continue\n        else:\n            out.append(t)\n    return out\n\ndf['tokens'] = df['cleaned_text'].apply(tokenize_clean)\ndf.to_csv("../data/processed/support_tickets_cleaned.csv", index=False)\nprint("Saved cleaned dataset:", df.shape)`
    ),
  ]);

  const nb3 = buildNotebookJson([
    mdCell(`# 03 — Exploratory Data Analysis (EDA)\n\nVisualizes ticket categories, class imbalance, priority, volume over time, text length, word frequencies, and cross-tabulations (channel vs category, priority vs category, length vs priority).`),
    codeCell(
      `import pandas as pd\nimport matplotlib.pyplot as plt\nimport seaborn as sns\nfrom collections import Counter\n\nsns.set_theme(style="whitegrid")\ndf = pd.read_csv("../data/processed/support_tickets_cleaned.csv")\ndf['created_at'] = pd.to_datetime(df['created_at'], errors='coerce', utc=True)\ndf['text_length'] = df['cleaned_text'].fillna('').str.len()`
    ),
    codeCell(
      `# 1. Category & Priority distributions\nfig, axes = plt.subplots(1, 2, figsize=(13, 4.5))\ndf['category'].value_counts().plot(kind='barh', ax=axes[0], color='#1D4ED8')\naxes[0].set_title('Tickets by Category (Check Imbalance)')\naxes[0].invert_yaxis()\n\npriority_order = ['Low', 'Medium', 'High', 'Urgent']\ndf['priority'].value_counts().reindex(priority_order).plot(kind='bar', ax=axes[1], color='#0D9488')\naxes[1].set_title('Tickets by Priority')\nplt.tight_layout()\nplt.show()\n\n# Imbalance ratio\ncounts = df['category'].value_counts()\nprint(f"Majority/Minority Imbalance Ratio: {counts.max() / counts.min():.2f}:1")`
    ),
    codeCell(
      `# 2. Volume over time, average text length by category, cross-tabs\ndf.set_index('created_at').resample('W').size().plot(figsize=(11, 3.8), title='Weekly Ticket Volume')\nplt.ylabel('Tickets')\nplt.show()\n\nprint("\\n--- Avg Text Length by Category ---")\nprint(df.groupby('category')['text_length'].agg(['count', 'mean', 'median', 'std']).round(1))\n\nprint("\\n--- Channel vs Category (row %) ---")\nprint(pd.crosstab(df['category'], df['channel'], normalize='index').mul(100).round(1))\n\nprint("\\n--- Priority vs Category ---")\nprint(pd.crosstab(df['category'], df['priority']))`
    ),
    codeCell(
      `# 3. Ticket length vs priority & top words per category\nsns.boxplot(data=df, x='priority', y='text_length', order=priority_order)\nplt.title('Ticket Text Length by Priority')\nplt.show()\n\nall_words = " ".join(df['cleaned_text'].fillna('')).split()\nprint("Top 15 words overall:", Counter(all_words).most_common(15))`
    ),
  ]);

  const nb4 = buildNotebookJson([
    mdCell(
      `# 04 — Statistics & Hypothesis Testing\n\nComputed summary from current workspace (\`alpha = 0.05\`):\n- **ANOVA (Ticket Length ~ Priority):** F = ${ctx.anovaResult.fStat.toFixed(3)}, p = ${formatPValue(ctx.anovaResult.pValue)}\n- **Chi-Square (Category vs Channel):** χ² = ${ctx.chi2Result.chi2.toFixed(3)}, df = ${ctx.chi2Result.df}, Cramér's V = ${ctx.chi2Result.cramersV.toFixed(3)}, p = ${formatPValue(ctx.chi2Result.pValue)}\n- **Time Volume Test:** χ² = ${ctx.timeTestResult.chi2.toFixed(3)}, p = ${formatPValue(ctx.timeTestResult.pValue)}`
    ),
    codeCell(
      `import pandas as pd\nfrom scipy import stats\nimport numpy as np\n\ndf = pd.read_csv("../data/processed/support_tickets_cleaned.csv")\ndf['text_length'] = df['cleaned_text'].fillna('').str.len()\ndf['created_at'] = pd.to_datetime(df['created_at'], errors='coerce', utc=True)\n\n# Test 1: Does average ticket length differ between priority groups?\n# H0: Mean text length is equal across all priority groups.\n# H1: At least one priority group has a different mean text length.\ngroups = [g['text_length'].values for _, g in df.groupby('priority')]\nf_stat, p_val = stats.f_oneway(*groups)\nh_stat, kw_p = stats.kruskal(*groups)\nprint(f"One-Way ANOVA: F={f_stat:.3f}, p={p_val:.5f}")\nprint(f"Kruskal-Wallis check: H={h_stat:.3f}, p={kw_p:.5f}")`
    ),
    codeCell(
      `# Test 2: Is ticket category associated with channel?\n# H0: Category and channel are statistically independent.\n# H1: Category and channel are associated.\nct = pd.crosstab(df['category'], df['channel'])\nchi2, p, dof, expected = stats.chi2_contingency(ct)\nn = ct.values.sum()\nmin_dim = min(ct.shape) - 1\ncramers_v = np.sqrt(chi2 / (n * min_dim))\nprint(f"Chi-Square Independence: chi2={chi2:.3f}, df={dof}, p={p:.5f}, Cramers V={cramers_v:.3f}")`
    ),
    codeCell(
      `# Test 3: Does ticket volume differ between weekdays and weekends?\n# H0: Tickets arrive uniformly (5/7 weekday, 2/7 weekend).\n# H1: Ticket arrival rate differs between weekday and weekend.\nis_weekend = df['created_at'].dt.dayofweek >= 5\nobs = [int((~is_weekend).sum()), int(is_weekend.sum())]\nn = sum(obs)\nexp = [n * (5/7), n * (2/7)]\nchi2_t, p_t = stats.chisquare(obs, f_exp=exp)\nprint(f"Weekday vs Weekend: obs={obs}, exp={[round(e,1) for e in exp]}, chi2={chi2_t:.3f}, p={p_t:.5f}")`
    ),
  ]);

  const nb5 = buildNotebookJson([
    mdCell(
      `# 05 — Feature Engineering\n\nEngineers arrival-time text, punctuation, negation, temporal, encoded categorical, and sparse TF-IDF features (**without** any post-resolution leakage columns!).\n\nTF-IDF Configuration: \`ngram_range=(1, ${ctx.tfidfConfig.ngramMax})\`, \`min_df=${ctx.tfidfConfig.minDf}\`, \`max_features=${ctx.tfidfConfig.maxFeatures}\`\nResulting Matrix Shape: \`(${ctx.tfidfSummary.nDocs}, ${ctx.tfidfSummary.nFeatures})\` — Sparsity: \`${ctx.tfidfSummary.sparsityPct.toFixed(2)}%\``
    ),
    codeCell(
      `import pandas as pd\nfrom sklearn.feature_extraction.text import TfidfVectorizer\n\ndf = pd.read_csv("../data/processed/support_tickets_cleaned.csv")\ndf['created_at'] = pd.to_datetime(df['created_at'], errors='coerce', utc=True)\n\n# Drop leakage columns BEFORE modeling!\nLEAKAGE_COLS = ['agent_response', 'resolution_note', 'resolution_time_hrs', 'final_escalation_team', 'customer_satisfaction_score']\ndf = df.drop(columns=[c for c in LEAKAGE_COLS if c in df.columns])\n\n# Text & punctuation features\nraw_combo = (df['subject'].fillna('') + ' ' + df['description'].fillna('')).str.strip()\ndf['text_length'] = df['cleaned_text'].fillna('').str.len()\ndf['word_count'] = df['cleaned_text'].fillna('').str.split().str.len()\ndf['char_count'] = df['cleaned_text'].fillna('').str.replace(' ', '', regex=False).str.len()\ndf['question_count'] = raw_combo.str.count(r'\\?')\ndf['exclamation_count'] = raw_combo.str.count(r'!')\ndf['has_question'] = (df['question_count'] > 0).astype(int)\ndf['has_exclamation'] = (df['exclamation_count'] > 0).astype(int)\n\n# Time features\ndf['hour'] = df['created_at'].dt.hour\ndf['day_of_week'] = df['created_at'].dt.dayofweek\ndf['is_weekend'] = (df['day_of_week'] >= 5).astype(int)\ndf['is_business_hours'] = ((df['hour'] >= 8) & (df['hour'] < 18) & (df['is_weekend'] == 0)).astype(int)\n\n# Encoding\npriority_map = {'Low': 0, 'Medium': 1, 'High': 2, 'Urgent': 3}\ndf['priority_ordinal'] = df['priority'].map(priority_map)\ndf = pd.get_dummies(df, columns=['channel'], prefix='ch', dtype=int)\n\n# TF-IDF Vectorizer (Level 1 feature matrix only — NO classifier trained yet!)\nvectorizer = TfidfVectorizer(\n    ngram_range=(1, ${ctx.tfidfConfig.ngramMax}),\n    min_df=${ctx.tfidfConfig.minDf},\n    max_features=${ctx.tfidfConfig.maxFeatures}\n)\nX_tfidf = vectorizer.fit_transform(df['cleaned_text'].fillna(''))\nprint("TF-IDF shape:", X_tfidf.shape)\nprint("Sparsity (%):", round((1 - X_tfidf.nnz / (X_tfidf.shape[0] * X_tfidf.shape[1])) * 100, 2))\ndf.to_csv("../data/processed/engineered_features.csv", index=False)`
    ),
  ]);

  return {
    '01_data_understanding.ipynb': nb1,
    '02_text_cleaning.ipynb': nb2,
    '03_eda.ipynb': nb3,
    '04_statistics.ipynb': nb4,
    '05_feature_engineering.ipynb': nb5,
  };
}

export function generateReports(ctx: DeliverableContext): Record<string, string> {
  const { cleaningStats: s, cleaningConfig: cfg } = ctx;
  const maxCat = ctx.categoryCounts[0];
  const minCat = ctx.categoryCounts[ctx.categoryCounts.length - 1];
  const ratio = maxCat && minCat && minCat.count > 0 ? (maxCat.count / minCat.count).toFixed(2) : 'N/A';

  const cleaningReport = `# Text-Cleaning Report\n\n- **Source dataset:** ${ctx.sourceName} (${ctx.isSynthetic ? 'Synthetic / Anonymized' : 'User-uploaded'})\n- **Rows before cleaning:** ${s.rawRows}\n- **Rows after cleaning:** ${s.cleanedRows}\n- **Duplicates dropped:** ${s.droppedDuplicates}\n- **Rows dropped for missing text:** ${s.droppedMissing}\n- **Missing subjects detected:** ${s.missingSubjectCount}\n- **Missing descriptions detected:** ${s.missingDescriptionCount}\n- **Tickets with HTML/entities cleaned:** ${s.htmlTagsRemoved}\n- **Tickets with extra whitespace normalized:** ${s.whitespaceFixedCount}\n- **Total tokens (raw -> cleaned):** ${s.rawTotalTokens} -> ${s.cleanedTotalTokens}\n- **Tickets with negations preserved:** ${s.negationTicketsCount} (${s.negationTokensPreserved} negation tokens kept)\n\n## Active Pipeline Settings\n- Missing text handling: \`${cfg.handleMissing}\`\n- Remove duplicates: \`${cfg.removeDuplicates}\`\n- Strip HTML markup: \`${cfg.stripHtml}\`\n- Normalize whitespace: \`${cfg.normalizeWhitespace}\`\n- Standardize lowercase: \`${cfg.lowercase}\`\n- Strip punctuation: \`${cfg.stripPunctuation}\` (keep \`?\` and \`!\`: \`${cfg.keepUrgencyMarks}\`)\n- Remove stopwords: \`${cfg.removeStopwords}\`\n- Preserve negations (\`not\`, \`never\`, \`cannot\`, etc.): \`${cfg.preserveNegations}\`\n`;

  const imbalanceLines = ctx.categoryCounts
    .map((c) => `| ${c.name} | ${c.count} | ${c.pct.toFixed(1)}% |`)
    .join('\n');

  const classImbalanceReport = `# Class-Imbalance Report\n\n| Category | Ticket Count | Share (%) |\n| :--- | ---: | ---: |\n${imbalanceLines}\n\n## Key Findings\n- **Majority class:** ${maxCat?.name ?? 'N/A'} (${maxCat?.count ?? 0} tickets, ${maxCat?.pct.toFixed(1) ?? 0}%)\n- **Minority class:** ${minCat?.name ?? 'N/A'} (${minCat?.count ?? 0} tickets, ${minCat?.pct.toFixed(1) ?? 0}%)\n- **Majority-to-minority imbalance ratio:** **${ratio}:1**\n- **Why accuracy will mislead in Level 2:** A naive majority-class classifier would always predict *${maxCat?.name ?? 'the majority class'}* and score **${maxCat?.pct.toFixed(1) ?? 0}% accuracy** while achieving **0% recall** on every smaller department. Level 2 must evaluate **Macro-F1**, per-class **Recall**, and the **Confusion Matrix**.\n`;

  const dictRows = ctx.columnSpecs
    .map(
      (c) => `| \`${c.column}\` | ${c.type} | ${c.meaning} | ${c.studentQuestion} | ${c.trueRole.replace('_', ' ')} |`
    )
    .join('\n');

  const dataDictionary = `# Data Dictionary\n\n| Column | Type | Meaning | Student Question | Role |\n| :--- | :--- | :--- | :--- | :--- |\n${dictRows}\n`;

  const auditRows = ctx.columnSpecs
    .map((c) => {
      const choice = ctx.auditDecisions[c.column] ?? c.trueRole;
      const status =
        choice === c.trueRole ? 'PASS' : 'REVIEW';
      return `| \`${c.column}\` | ${c.trueRole} | ${choice} | ${status} | ${c.reason} |`;
    })
    .join('\n');

  const leakageChecklist = `# Data Leakage Checklist (Level 1)\n\n> **Golden Rule:** Only information available *when a ticket first arrives* can be used as an input feature for routing or priority prediction.\n\n| Column | True Role | Your Audit | Status | Rationale |\n| :--- | :--- | :--- | :--- | :--- |\n${auditRows}\n`;

  const readme = `# Project 11 — Customer Support Ticket Intelligence (Level 1: Foundations)\n\nThis repository pack contains the completed **Level 1 — Foundations** deliverables generated from TicketSense.\nNo final NLP or ML classifier is trained in Level 1, per the Student Project Guide.\n\n## Suggested Folder Structure\n\`\`\`\nsupport-ticket-ai/\n├── data/\n│   ├── raw/support_tickets_raw.csv\n│   └── processed/\n│       ├── support_tickets_cleaned.csv\n│       └── engineered_features.csv\n├── notebooks/\n│   ├── 01_data_understanding.ipynb\n│   ├── 02_text_cleaning.ipynb\n│   ├── 03_eda.ipynb\n│   ├── 04_statistics.ipynb\n│   └── 05_feature_engineering.ipynb\n├── reports/\n│   ├── text_cleaning_report.md\n│   ├── class_imbalance_report.md\n│   ├── data_dictionary.md\n│   └── leakage_checklist.md\n└── README.md\n\`\`\`\n\n## Dataset Notice\n- Source: \`${ctx.sourceName}\`\n- ${ctx.isSynthetic ? 'This dataset is **synthetic** and contains zero real customer PII (no real names, phone numbers, emails, or account numbers).' : 'User-uploaded dataset. Confirm all PII is anonymized before sharing or committing to GitHub.'}\n`;

  return {
    'text_cleaning_report.md': cleaningReport,
    'class_imbalance_report.md': classImbalanceReport,
    'data_dictionary.md': dataDictionary,
    'leakage_checklist.md': leakageChecklist,
    'README.md': readme,
  };
}

export async function exportFullZipPackage(ctx: DeliverableContext) {
  const zip = new JSZip();
  const notebooks = generateNotebooks(ctx);
  const reports = generateReports(ctx);

  Object.entries(notebooks).forEach(([name, content]) => {
    zip.file(`notebooks/${name}`, content);
  });
  Object.entries(reports).forEach(([name, content]) => {
    if (name === 'README.md') zip.file(name, content);
    else zip.file(`reports/${name}`, content);
  });

  const rawCols = Array.from(
    new Set(ctx.rawTickets.flatMap((r) => Object.keys(r)))
  );
  zip.file(
    'data/raw/support_tickets_raw.csv',
    serializeTicketsCsv(ctx.rawTickets as Record<string, unknown>[], rawCols)
  );

  const cleanedCols = [
    'ticket_id',
    'subject',
    'description',
    'cleaned_subject',
    'cleaned_description',
    'cleaned_text',
    'category',
    'priority',
    'channel',
    'created_at',
  ];
  zip.file(
    'data/processed/support_tickets_cleaned.csv',
    serializeTicketsCsv(
      ctx.cleanedTickets as unknown as Record<string, unknown>[],
      cleanedCols
    )
  );

  const engFlat = ctx.engineeredRows.map((r) => {
    const ohe: Record<string, unknown> = {};
    ctx.channels.forEach((c) => {
      ohe[`ch_${c.toLowerCase().replace(/\s+/g, '_')}`] = r.channel_ohe[c] ?? 0;
    });
    return {
      ticket_id: r.ticket_id,
      category: r.category,
      category_encoded: r.category_encoded,
      priority: r.priority,
      priority_ordinal: r.priority_ordinal,
      channel: r.channel,
      text_length: r.text_length,
      word_count: r.word_count,
      char_count: r.char_count,
      question_count: r.question_count,
      exclamation_count: r.exclamation_count,
      has_question: r.has_question,
      has_exclamation: r.has_exclamation,
      has_negation: r.has_negation,
      avg_word_length: r.avg_word_length,
      hour: r.hour,
      day_of_week: r.day_of_week,
      is_weekend: r.is_weekend,
      is_business_hours: r.is_business_hours,
      ...ohe,
    };
  });
  const engCols = engFlat.length > 0 ? Object.keys(engFlat[0]) : ['ticket_id'];
  zip.file('data/processed/engineered_features.csv', serializeTicketsCsv(engFlat, engCols));

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'project11_level1_foundations.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
