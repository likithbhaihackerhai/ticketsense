import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import type { CleanedTicket, StepId } from '../types/ticket';
import { getTopNgrams } from '../utils/features';
import { summarizeNumeric } from '../utils/statistics';

interface Step4Props {
  tickets: CleanedTicket[];
  onNavigate: (step: StepId) => void;
}

const PRIORITY_ORDER = ['Low', 'Medium', 'High', 'Urgent'];
const CHANNEL_COLORS = ['#1D4ED8', '#0D9488', '#D97706', '#64748B', '#7C3AED'];
const PRIORITY_COLORS: Record<string, string> = {
  Low: '#64748B',
  Medium: '#0284C7',
  High: '#D97706',
  Urgent: '#DC2626',
};

export default function Step4EDA({ tickets, onNavigate }: Step4Props) {
  const [timeGranularity, setTimeGranularity] = useState<'week' | 'day'>('week');
  const [ngramSize, setNgramSize] = useState<1 | 2>(1);
  const [wordCategory, setWordCategory] = useState<string>('ALL');

  const eda = useMemo(() => {
    const total = tickets.length || 1;

    // 1. Category counts + imbalance
    const catMap = new Map<string, number>();
    const prioMap = new Map<string, number>();
    tickets.forEach((t) => {
      const c = String(t.category || 'Unknown');
      const p = String(t.priority || 'Unknown');
      catMap.set(c, (catMap.get(c) ?? 0) + 1);
      prioMap.set(p, (prioMap.get(p) ?? 0) + 1);
    });

    const byCategory = Array.from(catMap.entries())
      .map(([name, count]) => ({
        name,
        shortName: name.length > 18 ? name.split(' ')[0] : name,
        count,
        pct: Number(((count / total) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.count - a.count);

    const maxCat = byCategory[0];
    const minCat = byCategory[byCategory.length - 1];
    const imbalanceRatio =
      maxCat && minCat && minCat.count > 0 ? maxCat.count / minCat.count : 0;

    // 2. Priority counts
    const allPrios = Array.from(
      new Set([...PRIORITY_ORDER.filter((p) => prioMap.has(p)), ...prioMap.keys()])
    );
    const byPriority = allPrios.map((name) => ({
      name,
      count: prioMap.get(name) ?? 0,
      pct: Number((((prioMap.get(name) ?? 0) / total) * 100).toFixed(1)),
    }));

    // 3. Volume over time
    const timeBuckets = new Map<string, number>();
    tickets.forEach((t) => {
      if (!t.createdDate) return;
      const d = new Date(t.createdDate.getTime());
      let key: string;
      if (timeGranularity === 'week') {
        const day = d.getUTCDay();
        const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
        d.setUTCDate(diff);
        key = d.toISOString().slice(0, 10);
      } else {
        key = d.toISOString().slice(0, 10);
      }
      timeBuckets.set(key, (timeBuckets.get(key) ?? 0) + 1);
    });
    const overTime = Array.from(timeBuckets.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, count]) => ({ date: date.slice(5), count }));

    // 4. Avg text length by category
    const lenByCatMap = new Map<string, number[]>();
    tickets.forEach((t) => {
      const c = String(t.category || 'Unknown');
      if (!lenByCatMap.has(c)) lenByCatMap.set(c, []);
      lenByCatMap.get(c)!.push(t.cleaned_text.length);
    });
    const avgLenByCategory = byCategory.map((c) => {
      const s = summarizeNumeric(lenByCatMap.get(c.name) ?? []);
      return {
        name: c.shortName,
        fullName: c.name,
        mean: Number(s.mean.toFixed(1)),
        median: Number(s.median.toFixed(1)),
      };
    });

    // 5. Length vs Priority
    const lenByPrioMap = new Map<string, number[]>();
    tickets.forEach((t) => {
      const p = String(t.priority || 'Unknown');
      if (!lenByPrioMap.has(p)) lenByPrioMap.set(p, []);
      lenByPrioMap.get(p)!.push(t.cleaned_text.length);
    });
    const lengthVsPriority = allPrios.map((p) => {
      const s = summarizeNumeric(lenByPrioMap.get(p) ?? []);
      return {
        priority: p,
        mean: Number(s.mean.toFixed(1)),
        median: Number(s.median.toFixed(1)),
        p25: Number(s.p25.toFixed(1)),
        p75: Number(s.p75.toFixed(1)),
        iqr: Number((s.p75 - s.p25).toFixed(1)),
        n: s.count,
      };
    });

    // 6. Channel vs Category
    const channels = Array.from(new Set(tickets.map((t) => String(t.channel || 'Unknown')))).sort();
    const channelVsCategory = byCategory.map((cat) => {
      const row: Record<string, string | number> = { name: cat.shortName, fullName: cat.name };
      const subset = tickets.filter((t) => String(t.category) === cat.name);
      channels.forEach((ch) => {
        row[ch] = subset.filter((t) => String(t.channel) === ch).length;
      });
      return row;
    });

    // 7. Priority vs Category matrix
    const priorityMatrix = byCategory.map((cat) => {
      const subset = tickets.filter((t) => String(t.category) === cat.name);
      const counts = allPrios.map((p) => ({
        priority: p,
        count: subset.filter((t) => String(t.priority) === p).length,
        pct: ((subset.filter((t) => String(t.priority) === p).length / (subset.length || 1)) * 100),
      }));
      return { category: cat.name, total: subset.length, counts };
    });

    return {
      byCategory,
      maxCat,
      minCat,
      imbalanceRatio,
      byPriority,
      allPrios,
      overTime,
      avgLenByCategory,
      lengthVsPriority,
      channels,
      channelVsCategory,
      priorityMatrix,
    };
  }, [tickets, timeGranularity]);

  const topWordsOverall = useMemo(
    () => getTopNgrams(tickets, ngramSize, 12, 'ALL'),
    [tickets, ngramSize]
  );

  const topWordsByCat = useMemo(
    () => getTopNgrams(tickets, 1, 12, wordCategory),
    [tickets, wordCategory]
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-blue-700 tracking-wide">
            Step 4 of 7 · Notebook 03_eda.ipynb
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Exploratory Data Analysis & Class Imbalance
          </h1>
          <p className="text-[15px] text-slate-600">
            Live visualizations built on the{' '}
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {tickets.length}
            </span>{' '}
            cleaned tickets from Step 3.
          </p>
        </div>
        <button
          onClick={() => onNavigate('statistics')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Next: Hypothesis Tests
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Class-Imbalance Report Banner */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 lg:grid-cols-4 gap-4 items-center">
        <div className="lg:col-span-2 space-y-1">
          <p className="text-xs font-semibold text-amber-800">Class-Imbalance Report</p>
          <p className="text-sm text-slate-700 leading-relaxed">
            The largest queue (<strong>{eda.maxCat?.name}</strong>, {eda.maxCat?.pct}%) is{' '}
            <strong className="font-mono tabular-nums">{eda.imbalanceRatio.toFixed(2)}×</strong>{' '}
            larger than the smallest queue (<strong>{eda.minCat?.name}</strong>, {eda.minCat?.pct}%).
            In Level 2, a dummy classifier predicting only {eda.maxCat?.name} would score{' '}
            <strong className="font-mono tabular-nums">{eda.maxCat?.pct}% accuracy</strong> while
            missing 100% of every other team—always report <strong>Macro-F1</strong>.
          </p>
        </div>
        <div className="border-t lg:border-t-0 lg:border-l border-slate-100 pt-3 lg:pt-0 lg:pl-5">
          <p className="text-xs text-slate-500">Imbalance Ratio</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700">
            {eda.imbalanceRatio.toFixed(2)} : 1
          </p>
          <p className="text-xs text-slate-500">Majority / Minority</p>
        </div>
        <div className="border-t lg:border-t-0 lg:border-l border-slate-100 pt-3 lg:pt-0 lg:pl-5">
          <p className="text-xs text-slate-500">Majority Baseline Acc.</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {eda.maxCat?.pct.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-500">Zero recall on 5 classes</p>
        </div>
      </div>

      {/* Row 1: Category & Priority */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Tickets by Category</h2>
            <p className="text-xs text-slate-500">Sorted descending to expose class imbalance</p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eda.byCategory} layout="vertical" margin={{ left: 10, right: 20, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis dataKey="shortName" type="category" width={90} tick={{ fontSize: 11, fill: '#0F172A' }} />
                <Tooltip
                  formatter={(v) => [`${v} tickets`, 'Count']}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.name ?? ''}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {eda.byCategory.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={idx === eda.byCategory.length - 1 ? '#D97706' : '#1D4ED8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Tickets by Priority</h2>
            <p className="text-xs text-slate-500">Distribution across ordinal urgency levels</p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eda.byPriority} margin={{ left: 0, right: 12, top: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#0F172A' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(v) => [`${v} tickets`, 'Count']} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={64}>
                  {eda.byPriority.map((entry) => (
                    <Cell key={entry.name} fill={PRIORITY_COLORS[entry.name] ?? '#1D4ED8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Volume over time */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Ticket Volume Over Time</h2>
            <p className="text-xs text-slate-500">Arrival trend aggregated across ticket creation timestamps</p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              onClick={() => setTimeGranularity('week')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                timeGranularity === 'week' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Weekly
            </button>
            <button
              onClick={() => setTimeGranularity('day')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                timeGranularity === 'day' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Daily
            </button>
          </div>
        </div>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={eda.overTime} margin={{ left: 0, right: 12, top: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip formatter={(v) => [`${v} tickets`, 'Volume']} />
              <Area
                type="monotone"
                dataKey="count"
                stroke="#1D4ED8"
                strokeWidth={2}
                fill="#DBEAFE"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Row 3: Average text length by category & Ticket length vs Priority */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Average Text Length by Category</h2>
            <p className="text-xs text-slate-500">Mean vs median character count (cleaned text)</p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eda.avgLenByCategory} margin={{ left: 0, right: 10, top: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#0F172A' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip labelFormatter={(_, p) => p?.[0]?.payload?.fullName ?? ''} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="mean" name="Mean chars" fill="#1D4ED8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="median" name="Median chars" fill="#0D9488" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Ticket Length vs Priority</h2>
            <p className="text-xs text-slate-500">Higher urgency tickets tend to carry longer descriptions</p>
          </div>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eda.lengthVsPriority} margin={{ left: 0, right: 10, top: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="priority" tick={{ fontSize: 12, fill: '#0F172A' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="mean" name="Mean length" fill="#4F46E5" radius={[4, 4, 0, 0]} maxBarSize={52} />
                <Bar dataKey="median" name="Median length" fill="#64748B" radius={[4, 4, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto pt-2 border-t border-slate-100">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 font-medium">
                  <th className="py-1 text-left">Priority</th>
                  <th className="py-1 text-right">n</th>
                  <th className="py-1 text-right">Mean</th>
                  <th className="py-1 text-right">Median</th>
                  <th className="py-1 text-right">IQR (p25–p75)</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums divide-y divide-slate-100">
                {eda.lengthVsPriority.map((r) => (
                  <tr key={r.priority}>
                    <td className="py-1.5 font-sans font-medium text-slate-800">{r.priority}</td>
                    <td className="py-1.5 text-right text-slate-600">{r.n}</td>
                    <td className="py-1.5 text-right text-slate-900">{r.mean}</td>
                    <td className="py-1.5 text-right text-slate-900">{r.median}</td>
                    <td className="py-1.5 text-right text-slate-600">
                      {r.p25.toFixed(0)}–{r.p75.toFixed(0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 4: Common words/phrases & Word frequency by category */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Common Words & Phrases</h2>
              <p className="text-xs text-slate-500">Top cleaned tokens across all tickets</p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              <button
                onClick={() => setNgramSize(1)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  ngramSize === 1 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Unigrams
              </button>
              <button
                onClick={() => setNgramSize(2)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  ngramSize === 2 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Bigrams
              </button>
            </div>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topWordsOverall} layout="vertical" margin={{ left: 16, right: 16, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis dataKey="term" type="category" width={110} tick={{ fontSize: 11, fill: '#0F172A' }} />
                <Tooltip formatter={(v) => [`${v} occurrences`, 'Frequency']} />
                <Bar dataKey="count" fill="#0D9488" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Word Frequency by Category</h2>
              <p className="text-xs text-slate-500">Top vocabulary inside each department</p>
            </div>
            <select
              value={wordCategory}
              onChange={(e) => setWordCategory(e.target.value)}
              className="text-xs px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              <option value="ALL">All Categories</option>
              {eda.byCategory.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topWordsByCat} layout="vertical" margin={{ left: 10, right: 16, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis dataKey="term" type="category" width={95} tick={{ fontSize: 11, fill: '#0F172A' }} />
                <Tooltip formatter={(v) => [`${v} occurrences`, 'Frequency']} />
                <Bar dataKey="count" fill="#1D4ED8" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 5: Channel vs Category & Priority vs Category Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Channel vs Category</h2>
            <p className="text-xs text-slate-500">Compare intake channels across departments (tested in Step 5)</p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eda.channelVsCategory} margin={{ left: 0, right: 10, top: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#0F172A' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip labelFormatter={(_, p) => p?.[0]?.payload?.fullName ?? ''} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {eda.channels.map((ch, idx) => (
                  <Bar
                    key={ch}
                    dataKey={ch}
                    stackId="a"
                    fill={CHANNEL_COLORS[idx % CHANNEL_COLORS.length]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 overflow-x-auto">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Priority vs Category Matrix</h2>
            <p className="text-xs text-slate-500">Cell values show count and row percentage within each category</p>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2 pr-3 text-left">Category</th>
                {eda.allPrios.map((p) => (
                  <th key={p} className="py-2 px-2 text-right">{p}</th>
                ))}
                <th className="py-2 pl-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {eda.priorityMatrix.map((row) => (
                <tr key={row.category}>
                  <td className="py-2.5 pr-3 font-sans font-medium text-slate-800 whitespace-nowrap">
                    {row.category}
                  </td>
                  {row.counts.map((c) => {
                    const alpha = Math.min(0.32, (c.pct / 100) * 0.55);
                    return (
                      <td
                        key={c.priority}
                        className="py-2.5 px-2 text-right"
                        style={{ backgroundColor: `rgba(29, 78, 216, ${alpha.toFixed(3)})` }}
                      >
                        <span className="font-semibold text-slate-900">{c.count}</span>
                        <span className="block text-[10px] text-slate-600">
                          {c.pct.toFixed(0)}%
                        </span>
                      </td>
                    );
                  })}
                  <td className="py-2.5 pl-2 text-right text-slate-600 font-semibold">
                    {row.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
