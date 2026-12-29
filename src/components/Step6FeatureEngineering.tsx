import { useState } from 'react';
import { ArrowRight, Download } from 'lucide-react';
import type {
  EngineeredRow,
  StepId,
  TfidfConfig,
  TfidfMatrixSummary,
} from '../types/ticket';
import { summarizeNumeric } from '../utils/statistics';

interface Step6Props {
  rows: EngineeredRow[];
  channels: string[];
  categoryCodeMap: Record<string, number>;
  tfidfConfig: TfidfConfig;
  tfidfSummary: TfidfMatrixSummary;
  onChangeTfidfConfig: (next: TfidfConfig) => void;
  onDownloadEngineeredCsv: () => void;
  onNavigate: (step: StepId) => void;
}

export default function Step6FeatureEngineering({
  rows,
  channels,
  categoryCodeMap,
  tfidfConfig,
  tfidfSummary,
  onChangeTfidfConfig,
  onDownloadEngineeredCsv,
  onNavigate,
}: Step6Props) {
  const [selectedDocIdx, setSelectedDocIdx] = useState(0);

  const lengthSummary = summarizeNumeric(rows.map((r) => r.text_length));
  const wordSummary = summarizeNumeric(rows.map((r) => r.word_count));
  const questionPct =
    (rows.filter((r) => r.has_question === 1).length / (rows.length || 1)) * 100;
  const exclamPct =
    (rows.filter((r) => r.has_exclamation === 1).length / (rows.length || 1)) * 100;
  const negPct =
    (rows.filter((r) => r.has_negation === 1).length / (rows.length || 1)) * 100;
  const bizPct =
    (rows.filter((r) => r.is_business_hours === 1).length / (rows.length || 1)) * 100;

  const safeDocIdx = Math.min(selectedDocIdx, Math.max(0, tfidfSummary.sampleVectors.length - 1));
  const activeVec = tfidfSummary.sampleVectors[safeDocIdx];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-blue-700 tracking-wide">
            Step 6 of 7 · Notebook 05_feature_engineering.ipynb
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Text, Time, Encoding & TF-IDF Feature Engineering
          </h1>
          <p className="text-[15px] text-slate-600">
            Transform cleaned arrival-time ticket text into numerical representations ready for
            Level 2 models. No classifier is trained in Level 1.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onDownloadEngineeredCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Features CSV
          </button>
          <button
            onClick={() => onNavigate('leakage')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Next: Leakage Check
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Feature Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Avg Text Length</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
            {lengthSummary.mean.toFixed(0)}
          </p>
          <p className="text-[11px] text-slate-500">chars (med {lengthSummary.median.toFixed(0)})</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Avg Word Count</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
            {wordSummary.mean.toFixed(1)}
          </p>
          <p className="text-[11px] text-slate-500">cleaned tokens</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Has Question (?)</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
            {questionPct.toFixed(1)}%
          </p>
          <p className="text-[11px] text-slate-500">inquiry indicator</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Has Exclamation (!)</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
            {exclamPct.toFixed(1)}%
          </p>
          <p className="text-[11px] text-slate-500">urgency signal</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Has Negation</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
            {negPct.toFixed(1)}%
          </p>
          <p className="text-[11px] text-slate-500">not / never / cannot</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Business Hours</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
            {bizPct.toFixed(1)}%
          </p>
          <p className="text-[11px] text-slate-500">Mon–Fri 08–17 UTC</p>
        </div>
      </div>

      {/* Interactive TF-IDF & N-Gram Explorer */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Sparse TF-IDF Vectorizer Inspector
            </h2>
            <p className="text-xs text-slate-500">
              Formula: <span className="font-mono">TF-IDF(t, d) = tf(t, d) × (ln((1 + N) / (1 + df(t))) + 1)</span> with L2 normalization
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-600">N-grams:</span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  onClick={() => onChangeTfidfConfig({ ...tfidfConfig, ngramMax: 1 })}
                  className={`px-2.5 py-1 font-mono font-medium rounded-md cursor-pointer ${
                    tfidfConfig.ngramMax === 1 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  (1, 1)
                </button>
                <button
                  onClick={() => onChangeTfidfConfig({ ...tfidfConfig, ngramMax: 2 })}
                  className={`px-2.5 py-1 font-mono font-medium rounded-md cursor-pointer ${
                    tfidfConfig.ngramMax === 2 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  (1, 2)
                </button>
              </div>
            </div>
            <label className="flex items-center gap-2 text-slate-600">
              <span>min_df:</span>
              <select
                value={tfidfConfig.minDf}
                onChange={(e) =>
                  onChangeTfidfConfig({ ...tfidfConfig, minDf: Number(e.target.value) })
                }
                className="font-mono px-2 py-1 bg-slate-50 border border-slate-300 rounded-md"
              >
                {[1, 2, 3, 5, 10].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-slate-600">
              <span>max_features:</span>
              <select
                value={tfidfConfig.maxFeatures}
                onChange={(e) =>
                  onChangeTfidfConfig({ ...tfidfConfig, maxFeatures: Number(e.target.value) })
                }
                className="font-mono px-2 py-1 bg-slate-50 border border-slate-300 rounded-md"
              >
                {[250, 500, 1000, 2000].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Matrix metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs bg-slate-50 border border-slate-200 rounded-lg p-4">
          <div>
            <p className="text-slate-500">Matrix Shape</p>
            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
              ({tfidfSummary.nDocs}, {tfidfSummary.nFeatures})
            </p>
          </div>
          <div>
            <p className="text-slate-500">Non-zero Entries</p>
            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
              {tfidfSummary.nonZeroEntries.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Matrix Sparsity</p>
            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-blue-700">
              {tfidfSummary.sparsityPct.toFixed(2)}%
            </p>
          </div>
          <div>
            <p className="text-slate-500">Active Representation</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">
              {tfidfConfig.ngramMax === 2 ? 'Unigrams + Bigrams' : 'Unigrams only'}
            </p>
          </div>
        </div>

        {/* Split: Single Ticket Vector Inspector + Global Vocabulary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Inspect Ticket Vector</h3>
              <select
                value={safeDocIdx}
                onChange={(e) => setSelectedDocIdx(Number(e.target.value))}
                className="text-xs font-mono px-2.5 py-1 bg-slate-50 border border-slate-300 rounded-md"
              >
                {tfidfSummary.sampleVectors.map((v, i) => (
                  <option key={v.ticket_id} value={i}>
                    {v.ticket_id} · {v.category}
                  </option>
                ))}
              </select>
            </div>
            {activeVec && (
              <>
                <p className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3 line-clamp-3">
                  {activeVec.cleaned_text}
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600 font-semibold">
                        <th className="py-1.5 text-left">Term / N-gram</th>
                        <th className="py-1.5 text-right">TF</th>
                        <th className="py-1.5 text-right">IDF</th>
                        <th className="py-1.5 text-right">TF-IDF Weight</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {activeVec.terms.map((t) => (
                        <tr key={t.term}>
                          <td className="py-1.5 text-slate-900">{t.term}</td>
                          <td className="py-1.5 text-right text-slate-600">{t.tf}</td>
                          <td className="py-1.5 text-right text-slate-600">{t.idf.toFixed(3)}</td>
                          <td className="py-1.5 text-right font-semibold text-blue-700">
                            {t.tfidf.toFixed(4)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Top Vocabulary Terms (by frequency)</h3>
            <div className="overflow-x-auto max-h-[340px] overflow-y-auto border border-slate-100 rounded-md">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-2 px-3 text-left">Term</th>
                    <th className="py-2 px-3 text-right">Doc Freq</th>
                    <th className="py-2 px-3 text-right">Total Count</th>
                    <th className="py-2 px-3 text-right">IDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {tfidfSummary.topTerms.map((term) => (
                    <tr key={term.term} className="hover:bg-slate-50/70">
                      <td className="py-1.5 px-3 text-slate-900">{term.term}</td>
                      <td className="py-1.5 px-3 text-right text-slate-600">{term.df}</td>
                      <td className="py-1.5 px-3 text-right text-slate-600">{term.totalCount}</td>
                      <td className="py-1.5 px-3 text-right text-slate-800">{term.idf.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Encoding mappings + Engineered Feature Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Category & Priority Encoding</h2>
          <div className="space-y-3 text-xs">
            <div>
              <p className="font-semibold text-slate-700 mb-1.5">Category Label Codes (target y)</p>
              <div className="divide-y divide-slate-100">
                {Object.entries(categoryCodeMap).map(([cat, code]) => (
                  <div key={cat} className="py-1.5 flex justify-between">
                    <span className="text-slate-700">{cat}</span>
                    <span className="font-mono font-semibold text-slate-900">{code}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="pt-2 border-t border-slate-100">
              <p className="font-semibold text-slate-700 mb-1.5">Priority Ordinal Scale</p>
              <p className="font-mono text-slate-700">
                Low → 0 · Medium → 1 · High → 2 · Urgent → 3
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Engineered Feature Matrix Preview</h2>
              <p className="text-xs text-slate-500">First 12 rows (leakage columns strictly excluded)</p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {rows.length} rows
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-mono text-slate-600">
                  <th className="py-2 px-3 text-left">ticket_id</th>
                  <th className="py-2 px-2 text-right">text_len</th>
                  <th className="py-2 px-2 text-right">words</th>
                  <th className="py-2 px-2 text-right">chars</th>
                  <th className="py-2 px-2 text-right">?</th>
                  <th className="py-2 px-2 text-right">!</th>
                  <th className="py-2 px-2 text-right">neg</th>
                  <th className="py-2 px-2 text-right">hour</th>
                  <th className="py-2 px-2 text-left">day</th>
                  <th className="py-2 px-2 text-right">wknd</th>
                  {channels.map((ch) => (
                    <th key={ch} className="py-2 px-2 text-right whitespace-nowrap">
                      ch_{ch.split(' ')[0].toLowerCase()}
                    </th>
                  ))}
                  <th className="py-2 px-3 text-right">prio_ord</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-slate-700">
                {rows.slice(0, 12).map((r) => (
                  <tr key={r.ticket_id} className="hover:bg-slate-50/70">
                    <td className="py-1.5 px-3 text-slate-900 font-medium">{r.ticket_id}</td>
                    <td className="py-1.5 px-2 text-right">{r.text_length}</td>
                    <td className="py-1.5 px-2 text-right">{r.word_count}</td>
                    <td className="py-1.5 px-2 text-right">{r.char_count}</td>
                    <td className="py-1.5 px-2 text-right">{r.question_count}</td>
                    <td className="py-1.5 px-2 text-right">{r.exclamation_count}</td>
                    <td className="py-1.5 px-2 text-right">{r.has_negation}</td>
                    <td className="py-1.5 px-2 text-right">{String(r.hour).padStart(2, '0')}</td>
                    <td className="py-1.5 px-2 text-left">{r.day_name}</td>
                    <td className="py-1.5 px-2 text-right">{r.is_weekend}</td>
                    {channels.map((ch) => (
                      <td key={ch} className="py-1.5 px-2 text-right">
                        {r.channel_ohe[ch] ?? 0}
                      </td>
                    ))}
                    <td className="py-1.5 px-3 text-right font-semibold text-blue-700">
                      {r.priority_ordinal}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
