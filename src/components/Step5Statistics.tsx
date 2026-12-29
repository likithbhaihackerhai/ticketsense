import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckCircle2, Info } from 'lucide-react';
import type {
  AnovaResult,
  ChiSquareResult,
  GoodnessOfFitResult,
  StepId,
} from '../types/ticket';
import { formatPValue } from '../utils/statistics';

interface Step5Props {
  anova: AnovaResult;
  chi2: ChiSquareResult;
  timeTest: GoodnessOfFitResult;
  timeMode: 'weekday_weekend' | 'business_offhours' | 'first_second_half';
  onChangeTimeMode: (m: 'weekday_weekend' | 'business_offhours' | 'first_second_half') => void;
  onNavigate: (step: StepId) => void;
}

export default function Step5Statistics({
  anova,
  chi2,
  timeTest,
  timeMode,
  onChangeTimeMode,
  onNavigate,
}: Step5Props) {
  const [alpha, setAlpha] = useState<0.01 | 0.05 | 0.1>(0.05);
  const [showExpected, setShowExpected] = useState(false);

  const rejectAnova = anova.pValue < alpha;
  const rejectChi2 = chi2.pValue < alpha;
  const rejectTime = timeTest.pValue < alpha;

  const cramersLabel =
    chi2.cramersV >= 0.3
      ? 'Moderate-to-strong association'
      : chi2.cramersV >= 0.15
      ? 'Weak-to-moderate association'
      : 'Very weak association';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-blue-700 tracking-wide">
            Step 5 of 7 · Notebook 04_statistics.ipynb
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Statistics & Hypothesis Testing
          </h1>
          <p className="text-[15px] text-slate-600">
            Validate visual patterns with formal tests before engineering predictive features. All
            statistics and p-values compute live from your cleaned dataset.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span>Significance α:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {([0.01, 0.05, 0.1] as const).map((val) => (
                <button
                  key={val}
                  onClick={() => setAlpha(val)}
                  className={`px-2.5 py-1 font-mono font-medium rounded-md cursor-pointer ${
                    alpha === val ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {val.toFixed(2)}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={() => onNavigate('features')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Next: Feature Engineering
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Test 1: One-Way ANOVA (Ticket Length across Priority Groups) */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-mono text-slate-500">Test 1 · One-Way ANOVA (+ Kruskal-Wallis check)</p>
            <h2 className="text-lg font-semibold text-slate-900">
              Does average ticket length differ between priority groups?
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>H₀:</strong> Mean cleaned text length is equal across all priority levels.{' '}
              <strong>H₁:</strong> At least one priority group has a different mean text length.
            </p>
          </div>
          <div className="text-left md:text-right shrink-0">
            <p className="text-xs text-slate-500">Decision at α = {alpha.toFixed(2)}</p>
            <p
              className={`mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold ${
                rejectAnova ? 'text-emerald-700' : 'text-slate-600'
              }`}
            >
              {rejectAnova ? <CheckCircle2 className="w-4 h-4" /> : <Info className="w-4 h-4" />}
              {rejectAnova ? 'Reject H₀ (Significant)' : 'Fail to Reject H₀'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
          <div>
            <p className="text-slate-500">F-statistic</p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
              {anova.fStat.toFixed(2)}
            </p>
            <p className="text-slate-500 font-mono tabular-nums">
              df = ({anova.dfBetween}, {anova.dfWithin})
            </p>
          </div>
          <div>
            <p className="text-slate-500">ANOVA p-value</p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-blue-700">
              {formatPValue(anova.pValue)}
            </p>
            <p className="text-slate-500">Parametric F-test</p>
          </div>
          <div>
            <p className="text-slate-500">Effect Size (η²)</p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
              {(anova.etaSquared * 100).toFixed(1)}%
            </p>
            <p className="text-slate-500">Variance explained</p>
          </div>
          <div>
            <p className="text-slate-500">Kruskal-Wallis H</p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
              {anova.kruskalH.toFixed(2)}
            </p>
            <p className="text-slate-500 font-mono tabular-nums">
              p {formatPValue(anova.kruskalPValue)}
            </p>
          </div>
          <div className="col-span-2 lg:col-span-1">
            <p className="text-slate-500">Business Interpretation</p>
            <p className="mt-1 text-slate-700 leading-relaxed">
              {rejectAnova
                ? 'Strong evidence that message length varies with urgency — worth engineering text_length & word_count features.'
                : 'No strong evidence that message length alone separates urgency tiers in this dataset.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2 text-left">Priority Group</th>
                  <th className="py-2 text-right">n</th>
                  <th className="py-2 text-right">Mean (chars)</th>
                  <th className="py-2 text-right">SD</th>
                  <th className="py-2 text-right">Median (IQR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {anova.groups.map((g) => (
                  <tr key={g.label}>
                    <td className="py-2 font-sans font-medium text-slate-900">{g.label}</td>
                    <td className="py-2 text-right text-slate-600">{g.n}</td>
                    <td className="py-2 text-right text-slate-900 font-medium">{g.mean.toFixed(1)}</td>
                    <td className="py-2 text-right text-slate-600">{g.std.toFixed(1)}</td>
                    <td className="py-2 text-right text-slate-600">
                      {g.median.toFixed(0)} ({g.iqr.toFixed(0)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={anova.groups} margin={{ left: 0, right: 10, top: 6, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#0F172A' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(v) => [`${Number(v).toFixed(1)} chars`, 'Mean']} />
                <Bar dataKey="mean" name="Mean chars" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={52} />
                <Bar dataKey="median" name="Median chars" fill="#0D9488" radius={[4, 4, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Test 2: Chi-Square Test of Independence (Category vs Channel) */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-mono text-slate-500">Test 2 · Chi-Square Test of Independence</p>
            <h2 className="text-lg font-semibold text-slate-900">
              Is ticket category associated with submission channel?
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>H₀:</strong> Ticket category and intake channel are independent.{' '}
              <strong>H₁:</strong> Category distribution depends on the channel used.
            </p>
          </div>
          <div className="text-left md:text-right shrink-0">
            <p className="text-xs text-slate-500">Decision at α = {alpha.toFixed(2)}</p>
            <p
              className={`mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold ${
                rejectChi2 ? 'text-emerald-700' : 'text-slate-600'
              }`}
            >
              {rejectChi2 ? <CheckCircle2 className="w-4 h-4" /> : <Info className="w-4 h-4" />}
              {rejectChi2 ? 'Reject H₀ (Associated)' : 'Fail to Reject H₀'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <p className="text-slate-500">Chi-Square (χ²)</p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
              {chi2.chi2.toFixed(2)}
            </p>
            <p className="text-slate-500 font-mono tabular-nums">df = {chi2.df} · N = {chi2.totalN}</p>
          </div>
          <div>
            <p className="text-slate-500">p-value</p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-blue-700">
              {formatPValue(chi2.pValue)}
            </p>
            <p className="text-slate-500">Independence test</p>
          </div>
          <div>
            <p className="text-slate-500">Cramér&apos;s V</p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
              {chi2.cramersV.toFixed(3)}
            </p>
            <p className="text-slate-500">{cramersLabel}</p>
          </div>
          <div className="col-span-2 lg:col-span-1">
            <p className="text-slate-500">Business Interpretation</p>
            <p className="mt-1 text-slate-700 leading-relaxed">
              {rejectChi2
                ? 'Customers pick specific channels for specific issues (e.g. Chat/Phone for lockouts, Email for billing). Keep one-hot encoded channel as a feature.'
                : 'Channel does not strongly distinguish categories; rely primarily on ticket text.'}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-700">
              Contingency Table ({showExpected ? 'Expected counts under H₀' : 'Observed counts'})
            </p>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                onClick={() => setShowExpected(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  !showExpected ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Observed
              </button>
              <button
                onClick={() => setShowExpected(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  showExpected ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Expected
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                  <th className="py-2 px-3 text-left">Category</th>
                  {chi2.colLabels.map((c) => (
                    <th key={c} className="py-2 px-3 text-right whitespace-nowrap">
                      {c}
                    </th>
                  ))}
                  <th className="py-2 px-3 text-right">Row Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {chi2.rowLabels.map((r, ri) => (
                  <tr key={r} className="hover:bg-slate-50/60">
                    <td className="py-2 px-3 font-sans font-medium text-slate-800 whitespace-nowrap">
                      {r}
                    </td>
                    {chi2.colLabels.map((c, ci) => {
                      const val = showExpected ? chi2.expected[ri][ci] : chi2.observed[ri][ci];
                      const diff = chi2.observed[ri][ci] - chi2.expected[ri][ci];
                      return (
                        <td key={c} className="py-2 px-3 text-right text-slate-800">
                          {showExpected ? val.toFixed(1) : val}
                          {!showExpected && Math.abs(diff) > 6 && (
                            <span
                              className={`ml-1 text-[10px] ${
                                diff > 0 ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {diff > 0 ? `+${diff.toFixed(0)}` : diff.toFixed(0)}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2 px-3 text-right font-semibold text-slate-700">
                      {chi2.rowTotals[ri]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Test 3: Time Period Volume Test */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-slate-500">Test 3 · Chi-Square Goodness-of-Fit (Rate Comparison)</p>
            <h2 className="text-lg font-semibold text-slate-900">
              Does ticket volume differ across selected time periods?
            </h2>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {(
                [
                  { id: 'weekday_weekend', label: 'Weekday vs Weekend' },
                  { id: 'business_offhours', label: 'Business vs Off-Hours' },
                  { id: 'first_second_half', label: 'First vs Second Half' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => onChangeTimeMode(m.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    timeMode === m.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>H₀:</strong> Tickets arrive at an equal uniform rate across both periods.{' '}
              <strong>H₁:</strong> Arrival rate differs significantly between periods.
            </p>
          </div>
          <div className="text-left md:text-right shrink-0">
            <p className="text-xs text-slate-500">Decision at α = {alpha.toFixed(2)}</p>
            <p
              className={`mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold ${
                rejectTime ? 'text-emerald-700' : 'text-slate-600'
              }`}
            >
              {rejectTime ? <CheckCircle2 className="w-4 h-4" /> : <Info className="w-4 h-4" />}
              {rejectTime ? 'Reject H₀ (Uneven Rate)' : 'Fail to Reject H₀'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-slate-500">χ² Statistic</p>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                  {timeTest.chi2.toFixed(2)}
                </p>
                <p className="text-slate-500 font-mono">df = {timeTest.df}</p>
              </div>
              <div>
                <p className="text-slate-500">p-value</p>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums text-blue-700">
                  {formatPValue(timeTest.pValue)}
                </p>
              </div>
            </div>
            <div className="space-y-2 pt-2 border-t border-slate-100">
              {timeTest.groups.map((g) => (
                <div key={g.label} className="flex justify-between gap-2">
                  <span className="text-slate-700">{g.label}</span>
                  <span className="font-mono tabular-nums text-slate-900 shrink-0">
                    {g.observed} obs ({g.expected.toFixed(1)} exp)
                  </span>
                </div>
              ))}
            </div>
            <p className="text-slate-700 leading-relaxed pt-2 border-t border-slate-100">
              {rejectTime
                ? 'Significant workload concentration detected — staffing shifts and time features (is_weekend, is_business_hours, hour) are well justified.'
                : 'No statistically significant difference in arrival rate across this selected split.'}
            </p>
          </div>

          <div className="lg:col-span-2 h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeTest.groups} margin={{ left: 0, right: 12, top: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#0F172A' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(v) => [`${Number(v).toFixed(1)} tickets`, 'Count']} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="observed" name="Observed tickets" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={64} />
                <Bar dataKey="expected" name="Expected under H₀" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={64} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
