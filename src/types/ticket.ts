export type StepId =
  | 'business'
  | 'understanding'
  | 'cleaning'
  | 'eda'
  | 'statistics'
  | 'features'
  | 'leakage'
  | 'deliverables';

export type TicketCategory =
  | 'Billing & Payments'
  | 'Technical Error'
  | 'Account Access'
  | 'Delivery & Shipping'
  | 'Refund & Returns'
  | 'Product Inquiry'
  | string;

export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Urgent' | string;

export type TicketChannel = 'Email' | 'Web Portal' | 'Live Chat' | 'Phone' | string;

export interface RawTicket {
  ticket_id: string;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  created_at: string; // ISO string
  channel: TicketChannel;
  // Post-resolution leakage columns intentionally included for Step 7 auditing
  agent_response: string;
  resolution_note: string;
  resolution_time_hrs: number | null;
  final_escalation_team: string;
  customer_satisfaction_score: number | null;
  [key: string]: unknown;
}

export interface CleaningConfig {
  handleMissing: 'fill_placeholder' | 'drop_rows';
  removeDuplicates: boolean;
  stripHtml: boolean;
  normalizeWhitespace: boolean;
  lowercase: boolean;
  stripPunctuation: boolean;
  keepUrgencyMarks: boolean; // keep ? and ! when stripPunctuation is true
  removeStopwords: boolean;
  preserveNegations: boolean; // keep not, no, never, cannot, didn't, won't, etc.
}

export interface CleanedTicket extends RawTicket {
  rowIndex: number;
  missingSubject: boolean;
  missingDescription: boolean;
  hadHtml: boolean;
  isDuplicate: boolean;
  cleaned_subject: string;
  cleaned_description: string;
  cleaned_text: string;
  raw_combined_text: string;
  tokens: string[];
  raw_tokens_count: number;
  negations_preserved: string[];
  negations_would_drop: string[];
  createdDate: Date | null;
}

export interface CleaningStats {
  rawRows: number;
  cleanedRows: number;
  droppedDuplicates: number;
  droppedMissing: number;
  missingSubjectCount: number;
  missingDescriptionCount: number;
  htmlTagsRemoved: number;
  whitespaceFixedCount: number;
  rawTotalTokens: number;
  cleanedTotalTokens: number;
  negationTicketsCount: number;
  negationTokensPreserved: number;
}

export interface NumericSummary {
  count: number;
  min: number;
  p25: number;
  median: number;
  mean: number;
  p75: number;
  p95: number;
  max: number;
  std: number;
}

export interface AnovaResult {
  fStat: number;
  dfBetween: number;
  dfWithin: number;
  pValue: number;
  etaSquared: number;
  kruskalH: number;
  kruskalPValue: number;
  groups: {
    label: string;
    n: number;
    mean: number;
    std: number;
    median: number;
    iqr: number;
  }[];
}

export interface ChiSquareResult {
  chi2: number;
  df: number;
  pValue: number;
  cramersV: number;
  totalN: number;
  rowLabels: string[];
  colLabels: string[];
  observed: number[][];
  expected: number[][];
  rowTotals: number[];
  colTotals: number[];
}

export interface GoodnessOfFitResult {
  chi2: number;
  df: number;
  pValue: number;
  groups: {
    label: string;
    observed: number;
    expected: number;
    rateLabel: string;
    rateObserved: number;
    rateExpected: number;
  }[];
}

export interface EngineeredRow {
  ticket_id: string;
  category: string;
  priority: string;
  channel: string;
  text_length: number;
  word_count: number;
  char_count: number;
  question_count: number;
  exclamation_count: number;
  has_question: 0 | 1;
  has_exclamation: 0 | 1;
  has_negation: 0 | 1;
  avg_word_length: number;
  hour: number;
  day_of_week: number;
  day_name: string;
  is_weekend: 0 | 1;
  is_business_hours: 0 | 1;
  category_encoded: number;
  priority_ordinal: number;
  channel_ohe: Record<string, 0 | 1>;
}

export interface TfidfConfig {
  ngramMax: 1 | 2;
  minDf: number;
  maxFeatures: number;
}

export interface TfidfTerm {
  term: string;
  df: number;
  idf: number;
  totalCount: number;
}

export interface TfidfMatrixSummary {
  nDocs: number;
  nFeatures: number;
  nonZeroEntries: number;
  sparsityPct: number;
  topTerms: TfidfTerm[];
  sampleVectors: {
    ticket_id: string;
    category: string;
    priority: string;
    cleaned_text: string;
    terms: { term: string; tf: number; idf: number; tfidf: number }[];
  }[];
}

export type ColumnRole = 'arrival_safe' | 'identifier' | 'target' | 'leakage';

export interface ColumnAuditSpec {
  column: string;
  type: string;
  meaning: string;
  studentQuestion: string;
  trueRole: ColumnRole;
  reason: string;
}

export interface DatasetMeta {
  sourceName: string;
  isSynthetic: boolean;
  uploadedAt: string | null;
  columns: string[];
}
