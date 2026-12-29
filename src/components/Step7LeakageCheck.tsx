import { AlertTriangle, ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import type { ColumnAuditSpec, ColumnRole, StepId } from '../types/ticket';

interface Step7Props {
  columnSpecs: ColumnAuditSpec[];
  decisions: Record<string, ColumnRole>;
  onChangeDecision: (column: string, role: ColumnRole) => void;
  onApplyRecommended: () => void;
  onResetAudit: () => void;
  onNavigate: (step: StepId) => void;
}

const ROLE_OPTIONS: { value: ColumnRole; label: string }[] = [
  { value: 'arrival_safe', label: 'Keep (at arrival)' },
  { value: 'identifier', label: 'Exclude (ID)' },
  { value: 'target', label: 'Target (y)' },
  { value: 'leakage', label: 'Drop (leakage)' },
];

export default function Step7LeakageCheck({
  columnSpecs,
  decisions,
  onChangeDecision,
  onApplyRecommended,
  onResetAudit,
  onNavigate,
}: Step7Props) {
  const leakageCols = columnSpecs.filter((c) => c.trueRole === 'leakage');
  const leakyKept = leakageCols.filter((c) => decisions[c.column] === 'arrival_safe');
  const matched = columnSpecs.filter((c) => decisions[c.column] === c.trueRole).length;
  const allVerified = matched === columnSpecs.length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-blue-700 tracking-wide">
            Step 7 of 7 · Golden Rule Verification
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Data Leakage Check & Intake Boundary Audit
          </h1>
          <p className="text-[15px] text-slate-600">
            Only information available <strong>when a ticket first arrives</strong> can be used for
            routing or priority prediction. Audit every column below before advancing to Level 2.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={onResetAudit}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Test Yourself
          </button>
          <button
            onClick={onApplyRecommended}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg cursor-pointer"
          >
            Apply Recommended Audit
          </button>
          <button
            onClick={() => onNavigate('deliverables')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Export Deliverables
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Audit Status Summary */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div className="md:col-span-2 flex items-start gap-3">
          {allVerified ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">
              {allVerified
                ? 'Leakage Audit Passed — Ready for Level 2'
                : leakyKept.length > 0
                ? `${leakyKept.length} post-resolution leakage column(s) currently marked as safe!`
                : `${columnSpecs.length - matched} column classification(s) need review`}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              {allVerified
                ? 'Every arrival-time feature, identifier, target label, and post-resolution leakage column is accurately classified. Your exported notebooks drop all leakage columns before vectorization.'
                : 'Using agent replies, resolution notes, closure time, final escalation team, or CSAT scores produces artificially high test accuracy that collapses in real production triage.'}
            </p>
          </div>
        </div>
        <div className="md:text-right border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-5">
          <p className="text-xs text-slate-500">Columns Verified</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {matched} / {columnSpecs.length}
          </p>
        </div>
      </div>

      {/* Column-by-column Interactive Checklist */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-3 px-4">Column</th>
                <th className="py-3 px-4">Description & Key Question</th>
                <th className="py-3 px-4">Your Classification</th>
                <th className="py-3 px-4">Audit Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {columnSpecs.map((col) => {
                const chosen = decisions[col.column] ?? 'arrival_safe';
                const correct = chosen === col.trueRole;
                return (
                  <tr key={col.column} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-mono font-semibold text-slate-900">{col.column}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{col.type}</p>
                    </td>
                    <td className="py-3.5 px-4 max-w-md space-y-1">
                      <p className="text-slate-800">{col.meaning}</p>
                      <p className="text-slate-500 italic">"{col.studentQuestion}"</p>
                      <p className="text-[11px] text-slate-600 pt-1">{col.reason}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1.5 max-w-[260px]">
                        {ROLE_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => onChangeDecision(col.column, opt.value)}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                              chosen === opt.value
                                ? opt.value === 'leakage'
                                  ? 'bg-red-50 border-red-300 text-red-800'
                                  : opt.value === 'arrival_safe'
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                  : 'bg-blue-50 border-blue-300 text-blue-800'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-medium">
                      {correct ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Review ({col.trueRole.replace('_', ' ')})
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
