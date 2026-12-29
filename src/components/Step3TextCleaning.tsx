import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import type { CleanedTicket, CleaningConfig, CleaningStats, StepId } from '../types/ticket';
import { DEFAULT_CLEANING_CONFIG, NEGATION_WORDS, tokenize } from '../utils/textCleaning';

interface Step3Props {
  analyzedTickets: CleanedTicket[];
  config: CleaningConfig;
  stats: CleaningStats;
  onChangeConfig: (next: CleaningConfig) => void;
  onNavigate: (step: StepId) => void;
}

const NEGATION_EXAMPLE = 'I did not receive my refund and cannot log in to check the invoice.';

export default function Step3TextCleaning({
  analyzedTickets,
  config,
  stats,
  onChangeConfig,
  onNavigate,
}: Step3Props) {
  const [sampleFilter, setSampleFilter] = useState<'negation' | 'html' | 'missing' | 'duplicate' | 'all'>('negation');

  const toggle = (key: keyof CleaningConfig) => {
    onChangeConfig({ ...config, [key]: !config[key] });
  };

  const samples = useMemo(() => {
    const list = analyzedTickets.filter((t) => {
      if (sampleFilter === 'negation') {
        const toks = tokenize(t.raw_combined_text);
        return toks.some((w) => NEGATION_WORDS.has(w));
      }
      if (sampleFilter === 'html') return t.hadHtml;
      if (sampleFilter === 'missing') return t.missingSubject || t.missingDescription;
      if (sampleFilter === 'duplicate') return t.isDuplicate;
      return true;
    });
    return list.slice(0, 8);
  }, [analyzedTickets, sampleFilter]);

  const tokenReductionPct =
    stats.rawTotalTokens > 0
      ? ((stats.rawTotalTokens - stats.cleanedTotalTokens) / stats.rawTotalTokens) * 100
      : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-blue-700 tracking-wide">
            Step 3 of 7 · Notebook 02_text_cleaning.ipynb
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Text Cleaning & Negation-Safe Preprocessing
          </h1>
          <p className="text-[15px] text-slate-600">
            Configure each cleaning step live. Every chart in EDA, every statistical test, and
            every TF-IDF feature updates automatically from this pipeline.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onChangeConfig(DEFAULT_CLEANING_CONFIG)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            onClick={() => onNavigate('eda')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Next: EDA
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quantified Text-Cleaning Report KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Rows Kept</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {stats.cleanedRows}
            <span className="text-xs font-normal text-slate-500"> / {stats.rawRows}</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            -{stats.droppedDuplicates} dup · -{stats.droppedMissing} missing
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">HTML Cleaned</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {stats.htmlTagsRemoved}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Tickets stripped of markup</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Whitespace Fixed</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {stats.whitespaceFixedCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Extra spaces / trims</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Token Reduction</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {tokenReductionPct.toFixed(1)}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            {stats.rawTotalTokens.toLocaleString()} → {stats.cleanedTotalTokens.toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500">Negations Kept</p>
          <p
            className={`mt-1 text-xl font-bold font-mono tabular-nums ${
              config.preserveNegations ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {stats.negationTokensPreserved}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Across {stats.negationTicketsCount} tickets
          </p>
        </div>
      </div>

      {/* Controls + Negation meaning check */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-slate-900">Pipeline Configuration</h2>
            <span className="text-xs text-slate-500">Toggle steps to see live impact</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="pb-3 border-b border-slate-100 sm:col-span-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-slate-900">Handle missing subject / description</p>
                <p className="text-xs text-slate-500">Fill placeholder text or drop incomplete rows</p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                <button
                  onClick={() => onChangeConfig({ ...config, handleMissing: 'fill_placeholder' })}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    config.handleMissing === 'fill_placeholder'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fill Placeholder
                </button>
                <button
                  onClick={() => onChangeConfig({ ...config, handleMissing: 'drop_rows' })}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    config.handleMissing === 'drop_rows'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Drop Rows
                </button>
              </div>
            </div>

            {(
              [
                {
                  key: 'removeDuplicates',
                  label: 'Remove duplicate tickets',
                  desc: 'Drop exact repeats after cleaning (keep first)',
                },
                {
                  key: 'stripHtml',
                  label: 'Strip HTML & decode entities',
                  desc: 'Remove <p>, <b>, <br/> and decode &amp;',
                },
                {
                  key: 'normalizeWhitespace',
                  label: 'Normalize whitespace',
                  desc: 'Collapse multiple spaces and trim ends',
                },
                {
                  key: 'lowercase',
                  label: 'Standardize lowercase',
                  desc: 'Merge "Refund", "REFUND", and "refund"',
                },
                {
                  key: 'stripPunctuation',
                  label: 'Clean punctuation',
                  desc: 'Remove decorative symbols carefully',
                },
                {
                  key: 'keepUrgencyMarks',
                  label: 'Keep ? and ! marks',
                  desc: 'Preserve question & urgency signals',
                },
                {
                  key: 'removeStopwords',
                  label: 'Filter basic stopwords',
                  desc: 'Remove filler tokens ("the", "is", "of")',
                },
                {
                  key: 'preserveNegations',
                  label: 'Preserve negation words',
                  desc: 'Always keep "not", "no", "never", "cannot"',
                },
              ] as const
            ).map((opt) => (
              <label
                key={opt.key}
                className="flex items-start justify-between gap-3 py-2 cursor-pointer"
              >
                <div>
                  <span className="block text-sm font-medium text-slate-900">{opt.label}</span>
                  <span className="block text-xs text-slate-500">{opt.desc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(config[opt.key])}
                  disabled={opt.key === 'keepUrgencyMarks' && !config.stripPunctuation}
                  onChange={() => toggle(opt.key)}
                  className="mt-1 h-4 w-4 accent-blue-700 rounded cursor-pointer disabled:opacity-40"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Crucial Level 1 lesson: Why not blindly remove stopwords */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Why Negations Must Not Be Blindly Removed
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Example ticket sentence:
          </p>
          <p className="text-xs font-mono bg-slate-50 border border-slate-200 rounded-md p-3 text-slate-800">
            "{NEGATION_EXAMPLE}"
          </p>
          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <p className="font-semibold text-red-700">Blind stopword removal (meaning flipped)</p>
              <p className="font-mono text-slate-700 bg-red-50/70 border border-red-200 rounded-md p-2.5">
                receive refund log check invoice
              </p>
              <p className="text-slate-500">Reads as if the customer <em>did</em> receive the refund.</p>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-emerald-700">Negation-safe tokens (recommended)</p>
              <p className="font-mono text-slate-800 bg-emerald-50/70 border border-emerald-200 rounded-md p-2.5">
                <span className="font-semibold underline">not</span> receive refund{' '}
                <span className="font-semibold underline">cannot</span> log check invoice
              </p>
              <p className="text-slate-500">
                Current setting:{' '}
                <strong className={config.preserveNegations ? 'text-emerald-700' : 'text-red-700'}>
                  {config.preserveNegations ? 'Negations preserved' : 'Negations dropped!'}
                </strong>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Live Before / After Ticket Inspector */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Before / After Ticket Diff</h2>
            <p className="text-xs text-slate-500">
              Inspect how your active pipeline transforms real tickets and tokens
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'negation', label: 'Negations' },
                { id: 'html', label: 'HTML Cleanup' },
                { id: 'missing', label: 'Missing Text' },
                { id: 'duplicate', label: 'Duplicates' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setSampleFilter(f.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sampleFilter === f.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-2.5 px-4">Ticket</th>
                <th className="py-2.5 px-4">Raw Text (Before)</th>
                <th className="py-2.5 px-4">Cleaned Text (After)</th>
                <th className="py-2.5 px-4">Resulting Tokens</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {samples.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No tickets match this filter in the current dataset.
                  </td>
                </tr>
              ) : (
                samples.map((t) => (
                  <tr key={`${t.ticket_id}-${t.rowIndex}`} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-mono font-medium text-slate-900">{t.ticket_id}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{t.category}</p>
                      {t.isDuplicate && (
                        <p className="text-[11px] text-amber-700 font-medium mt-0.5">
                          {config.removeDuplicates ? 'Dropped (duplicate)' : 'Kept (duplicate)'}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 max-w-xs break-words">
                      {t.raw_combined_text || <em className="text-red-600 font-sans">(empty row)</em>}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-900 max-w-xs break-words">
                      {t.cleaned_text || <em className="text-slate-400 font-sans">(empty)</em>}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p className="font-mono text-[11px] text-slate-700 leading-relaxed">
                        {t.tokens.slice(0, 14).map((tok, i) => {
                          const isNeg = NEGATION_WORDS.has(tok);
                          return (
                            <span
                              key={`${tok}-${i}`}
                              className={isNeg ? 'text-emerald-800 font-semibold underline mr-1.5' : 'mr-1.5'}
                            >
                              {tok}
                            </span>
                          );
                        })}
                        {t.tokens.length > 14 && (
                          <span className="text-slate-400">+{t.tokens.length - 14} more</span>
                        )}
                      </p>
                      {t.negations_would_drop.length > 0 && (
                        <p className="text-[11px] text-red-700 mt-1">
                          Dropped negation(s): {t.negations_would_drop.join(', ')}
                        </p>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
