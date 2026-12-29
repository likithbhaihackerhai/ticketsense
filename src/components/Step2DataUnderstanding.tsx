import { useMemo, useState } from 'react';
import { ArrowRight, Search, Upload } from 'lucide-react';
import type { CleanedTicket, ColumnAuditSpec, RawTicket, StepId } from '../types/ticket';
import { summarizeNumeric } from '../utils/statistics';

interface Step2Props {
  rawTickets: RawTicket[];
  analyzedTickets: CleanedTicket[];
  columnSpecs: ColumnAuditSpec[];
  sourceName: string;
  isSynthetic: boolean;
  onUploadClick: () => void;
  onNavigate: (step: StepId) => void;
}

export default function Step2DataUnderstanding({
  rawTickets,
  analyzedTickets,
  columnSpecs,
  sourceName,
  isSynthetic,
  onUploadClick,
  onNavigate,
}: Step2Props) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDefect, setFilterDefect] = useState<'all' | 'missing' | 'html' | 'duplicate'>('all');
  const [page, setPage] = useState(0);
  const pageSize = 10;

  const audit = useMemo(() => {
    const missingSubj = analyzedTickets.filter((t) => t.missingSubject).length;
    const missingDesc = analyzedTickets.filter((t) => t.missingDescription).length;
    const dupCount = analyzedTickets.filter((t) => t.isDuplicate).length;
    const htmlCount = analyzedTickets.filter((t) => t.hadHtml).length;
    const rawLengths = analyzedTickets.map((t) => t.raw_combined_text.length);
    const lenStats = summarizeNumeric(rawLengths);

    const validDates = analyzedTickets
      .map((t) => t.createdDate)
      .filter((d): d is Date => d !== null)
      .sort((a, b) => a.getTime() - b.getTime());
    const invalidTimestamps = analyzedTickets.length - validDates.length;

    const countBy = (fn: (t: RawTicket) => string) => {
      const m = new Map<string, number>();
      rawTickets.forEach((t) => {
        const k = fn(t) || '(blank)';
        m.set(k, (m.get(k) ?? 0) + 1);
      });
      return Array.from(m.entries())
        .map(([label, count]) => ({ label, count, pct: (count / (rawTickets.length || 1)) * 100 }))
        .sort((a, b) => b.count - a.count);
    };

    const categories = countBy((t) => String(t.category ?? ''));
    const priorities = countBy((t) => String(t.priority ?? ''));
    const channels = countBy((t) => String(t.channel ?? ''));

    return {
      missingSubj,
      missingDesc,
      dupCount,
      htmlCount,
      lenStats,
      minDate: validDates[0] ?? null,
      maxDate: validDates[validDates.length - 1] ?? null,
      invalidTimestamps,
      categories,
      priorities,
      channels,
    };
  }, [rawTickets, analyzedTickets]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return analyzedTickets.filter((t) => {
      if (filterDefect === 'missing' && !t.missingSubject && !t.missingDescription) return false;
      if (filterDefect === 'html' && !t.hadHtml) return false;
      if (filterDefect === 'duplicate' && !t.isDuplicate) return false;
      if (!q) return true;
      return (
        t.ticket_id.toLowerCase().includes(q) ||
        String(t.subject).toLowerCase().includes(q) ||
        String(t.description).toLowerCase().includes(q) ||
        String(t.category).toLowerCase().includes(q)
      );
    });
  }, [analyzedTickets, searchQuery, filterDefect]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const fmtDate = (d: Date | null) =>
    d ? d.toISOString().slice(0, 10) : 'N/A';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-blue-700 tracking-wide">
            Step 2 of 7 · Notebook 01_data_understanding.ipynb
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Data Understanding & Quality Inspection
          </h1>
          <p className="text-[15px] text-slate-600">
            Source: <span className="font-medium text-slate-800">{sourceName}</span> ·{' '}
            {isSynthetic ? 'Synthetic anonymized dataset' : 'Uploaded CSV'} ·{' '}
            <span className="font-mono tabular-nums">{rawTickets.length}</span> rows ×{' '}
            <span className="font-mono tabular-nums">{columnSpecs.length}</span> columns
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onUploadClick}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Upload CSV
          </button>
          <button
            onClick={() => onNavigate('cleaning')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Next: Text Cleaning
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Audit metrics strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Missing Subjects</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {audit.missingSubj}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            {((audit.missingSubj / (rawTickets.length || 1)) * 100).toFixed(1)}% of rows
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Missing Bodies</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {audit.missingDesc}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            {((audit.missingDesc / (rawTickets.length || 1)) * 100).toFixed(1)}% of rows
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Duplicate Tickets</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">
            {audit.dupCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Exact subject + body match</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Rows With HTML</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {audit.htmlCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Markup tags / entities</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500">Timestamp Range</p>
          <p className="mt-1 text-sm font-semibold font-mono tabular-nums text-slate-900">
            {fmtDate(audit.minDate)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            to {fmtDate(audit.maxDate)} ({audit.invalidTimestamps} invalid)
          </p>
        </div>
      </div>

      {/* Text length stats + Class counts */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Raw Text Length (chars)</h2>
          <dl className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
            <dt className="text-slate-500">Min</dt>
            <dd className="text-right font-mono tabular-nums text-slate-900">{audit.lenStats.min.toFixed(0)}</dd>
            <dt className="text-slate-500">25th pct</dt>
            <dd className="text-right font-mono tabular-nums text-slate-900">{audit.lenStats.p25.toFixed(0)}</dd>
            <dt className="text-slate-500">Median</dt>
            <dd className="text-right font-mono tabular-nums font-medium text-slate-900">{audit.lenStats.median.toFixed(0)}</dd>
            <dt className="text-slate-500">Mean</dt>
            <dd className="text-right font-mono tabular-nums font-medium text-slate-900">{audit.lenStats.mean.toFixed(1)}</dd>
            <dt className="text-slate-500">95th pct</dt>
            <dd className="text-right font-mono tabular-nums text-slate-900">{audit.lenStats.p95.toFixed(0)}</dd>
            <dt className="text-slate-500">Max</dt>
            <dd className="text-right font-mono tabular-nums text-slate-900">{audit.lenStats.max.toFixed(0)}</dd>
            <dt className="text-slate-500">Std Dev</dt>
            <dd className="text-right font-mono tabular-nums text-slate-900">{audit.lenStats.std.toFixed(1)}</dd>
          </dl>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Category Counts</h2>
          <div className="space-y-2">
            {audit.categories.map((c) => (
              <div key={c.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-700 truncate pr-2">{c.label}</span>
                  <span className="font-mono tabular-nums text-slate-600 shrink-0">
                    {c.count} ({c.pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-700 rounded-full"
                    style={{ width: `${Math.min(100, c.pct * 2.5)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Priority Counts</h2>
          <div className="space-y-2">
            {audit.priorities.map((c) => (
              <div key={c.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-700">{c.label}</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {c.count} ({c.pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-600 rounded-full"
                    style={{ width: `${Math.min(100, c.pct * 1.8)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Channel Counts</h2>
          <div className="space-y-2">
            {audit.channels.map((c) => (
              <div key={c.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-700">{c.label}</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {c.count} ({c.pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-700 rounded-full"
                    style={{ width: `${Math.min(100, c.pct * 2.2)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Data Dictionary Table (Deliverable) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Data Dictionary
            </h2>
            <p className="text-xs text-slate-500">
              Columns, data types, meaning, and intake availability (note post-resolution columns audited in Step 7)
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {columnSpecs.length} columns
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Column</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Meaning</th>
                <th className="py-2.5 px-4">Student Question</th>
                <th className="py-2.5 px-4">Intake Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {columnSpecs.map((col) => (
                <tr key={col.column} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono font-medium text-slate-900 whitespace-nowrap">
                    {col.column}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">{col.type}</td>
                  <td className="py-2.5 px-4 text-slate-700">{col.meaning}</td>
                  <td className="py-2.5 px-4 text-slate-600">{col.studentQuestion}</td>
                  <td className="py-2.5 px-4 whitespace-nowrap font-medium">
                    {col.trueRole === 'leakage' ? (
                      <span className="text-red-700">Post-resolution (leakage)</span>
                    ) : col.trueRole === 'target' ? (
                      <span className="text-blue-700">Target label</span>
                    ) : col.trueRole === 'identifier' ? (
                      <span className="text-slate-500">Identifier</span>
                    ) : (
                      <span className="text-emerald-700">Available at arrival</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Raw Ticket Preview Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Raw Ticket Explorer</h2>
            <p className="text-xs text-slate-500">
              Showing <span className="font-mono tabular-nums">{filtered.length}</span> matching tickets
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Search subject, body, ID..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 w-52"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'missing', label: 'Missing text' },
                  { id: 'html', label: 'Has HTML' },
                  { id: 'duplicate', label: 'Duplicates' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    setFilterDefect(tab.id);
                    setPage(0);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filterDefect === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-4">Subject & Description</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Priority</th>
                <th className="py-2.5 px-4">Channel</th>
                <th className="py-2.5 px-4">Created</th>
                <th className="py-2.5 px-4">Detected Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No tickets match the current search or defect filter.
                  </td>
                </tr>
              ) : (
                pageRows.map((row) => {
                  const flags = [
                    row.missingSubject ? 'Blank subject' : null,
                    row.missingDescription ? 'Blank body' : null,
                    row.hadHtml ? 'HTML markup' : null,
                    row.isDuplicate ? 'Duplicate' : null,
                  ].filter(Boolean);
                  return (
                    <tr key={`${row.ticket_id}-${row.rowIndex}`} className="hover:bg-slate-50/70 align-top">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {row.ticket_id}
                      </td>
                      <td className="py-2.5 px-4 max-w-md">
                        <p className="font-medium text-slate-900 truncate">
                          {row.missingSubject ? <em className="text-red-600 font-normal">(missing subject)</em> : row.subject}
                        </p>
                        <p className="text-slate-600 line-clamp-2 mt-0.5 font-mono text-[11px]">
                          {row.missingDescription ? <em className="text-red-600 font-sans">(missing description)</em> : row.description}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">{row.category}</td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">{row.priority}</td>
                      <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">{row.channel}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {row.createdDate ? row.createdDate.toISOString().slice(0, 16).replace('T', ' ') : 'invalid'}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-slate-500">
                        {flags.length > 0 ? (
                          <span className={row.isDuplicate ? 'text-amber-700 font-medium' : 'text-red-700'}>
                            {flags.join(' · ')}
                          </span>
                        ) : (
                          'Clean'
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            Page {safePage + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="px-3 py-1.5 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Previous
            </button>
            <button
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="px-3 py-1.5 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
