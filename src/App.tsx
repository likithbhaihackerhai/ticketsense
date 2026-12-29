import { useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import {
  BarChart3,
  CheckSquare,
  ClipboardList,
  Database,
  Download,
  FolderArchive,
  Menu,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type {
  CleaningConfig,
  ColumnAuditSpec,
  ColumnRole,
  RawTicket,
  StepId,
  TfidfConfig,
} from './types/ticket';
import { generateSyntheticTickets, SYNTHETIC_COLUMN_SPECS } from './data/syntheticDataset';
import { DEFAULT_CLEANING_CONFIG, runCleaningPipeline } from './utils/textCleaning';
import {
  runChiSquareIndependence,
  runOneWayAnova,
  runTimeVolumeTest,
} from './utils/statistics';
import { buildEngineeredFeatures, computeTfidf } from './utils/features';
import {
  exportFullZipPackage,
  serializeTicketsCsv,
  downloadTextFile,
  type DeliverableContext,
} from './utils/deliverables';

import Step1BusinessProblem from './components/Step1BusinessProblem';
import Step2DataUnderstanding from './components/Step2DataUnderstanding';
import Step3TextCleaning from './components/Step3TextCleaning';
import Step4EDA from './components/Step4EDA';
import Step5Statistics from './components/Step5Statistics';
import Step6FeatureEngineering from './components/Step6FeatureEngineering';
import Step7LeakageCheck from './components/Step7LeakageCheck';
import DeliverablesView from './components/DeliverablesView';

const PRIORITY_ORDER = ['Low', 'Medium', 'High', 'Urgent'];

const NAV_ITEMS: { id: StepId; index: string; label: string; sub: string; icon: typeof Database }[] = [
  { id: 'business', index: '01', label: 'Business Problem', sub: 'Framing & scope', icon: ClipboardList },
  { id: 'understanding', index: '02', label: 'Data Understanding', sub: 'Schema & defects', icon: Database },
  { id: 'cleaning', index: '03', label: 'Text Cleaning', sub: 'Negation-safe prep', icon: Sparkles },
  { id: 'eda', index: '04', label: 'Exploratory Analysis', sub: 'Charts & imbalance', icon: BarChart3 },
  { id: 'statistics', index: '05', label: 'Hypothesis Tests', sub: 'ANOVA & Chi-Square', icon: SlidersHorizontal },
  { id: 'features', index: '06', label: 'Feature Engineering', sub: 'TF-IDF & encodings', icon: CheckSquare },
  { id: 'leakage', index: '07', label: 'Leakage Check', sub: 'Intake boundary audit', icon: ShieldAlert },
  { id: 'deliverables', index: '08', label: 'Deliverables & Viva', sub: 'Notebooks & reports', icon: FolderArchive },
];

function buildInitialAuditDecisions(specs: ColumnAuditSpec[]): Record<string, ColumnRole> {
  const init: Record<string, ColumnRole> = {};
  specs.forEach((s) => {
    init[s.column] = s.trueRole;
  });
  return init;
}

function inferRole(col: string): ColumnRole {
  const l = col.toLowerCase();
  if (/(id|uuid|key)$/.test(l) || l === 'ticket_id') return 'identifier';
  if (l === 'category' || l === 'priority' || l === 'queue' || l === 'department') return 'target';
  if (/(response|resolution|resolved|closed|csat|satisfaction|escalation|agent_note|outcome)/.test(l)) {
    return 'leakage';
  }
  return 'arrival_safe';
}

export default function App() {
  const initialSynthetic = useMemo(() => generateSyntheticTickets(600), []);
  const [rawTickets, setRawTickets] = useState<RawTicket[]>(initialSynthetic);
  const [columnSpecs, setColumnSpecs] = useState<ColumnAuditSpec[]>(SYNTHETIC_COLUMN_SPECS);
  const [sourceName, setSourceName] = useState('synthetic_support_tickets_600.csv');
  const [isSynthetic, setIsSynthetic] = useState(true);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [activeStep, setActiveStep] = useState<StepId>('business');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [cleaningConfig, setCleaningConfig] = useState<CleaningConfig>(DEFAULT_CLEANING_CONFIG);
  const [timeMode, setTimeMode] = useState<'weekday_weekend' | 'business_offhours' | 'first_second_half'>(
    'weekday_weekend'
  );
  const [tfidfConfig, setTfidfConfig] = useState<TfidfConfig>({
    ngramMax: 2,
    minDf: 2,
    maxFeatures: 1000,
  });

  const [auditDecisions, setAuditDecisions] = useState<Record<string, ColumnRole>>(() =>
    buildInitialAuditDecisions(SYNTHETIC_COLUMN_SPECS)
  );
  const [zipping, setZipping] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Core reactive pipeline
  const { allAnalyzed, cleaned, stats } = useMemo(
    () => runCleaningPipeline(rawTickets, cleaningConfig),
    [rawTickets, cleaningConfig]
  );

  const anovaResult = useMemo(() => {
    const groups = new Map<string, number[]>();
    cleaned.forEach((t) => {
      const p = String(t.priority || 'Unknown');
      if (!groups.has(p)) groups.set(p, []);
      groups.get(p)!.push(t.cleaned_text.length);
    });
    const extra = Array.from(groups.keys()).filter((k) => !PRIORITY_ORDER.includes(k));
    return runOneWayAnova(groups, [...PRIORITY_ORDER, ...extra]);
  }, [cleaned]);

  const chi2Result = useMemo(
    () =>
      runChiSquareIndependence(
        cleaned,
        (t) => String(t.category || 'Unknown'),
        (t) => String(t.channel || 'Unknown')
      ),
    [cleaned]
  );

  const timeTestResult = useMemo(
    () => runTimeVolumeTest(cleaned, timeMode),
    [cleaned, timeMode]
  );

  const { rows: engineeredRows, channels, categoryCodeMap } = useMemo(
    () => buildEngineeredFeatures(cleaned),
    [cleaned]
  );

  const tfidfSummary = useMemo(
    () => computeTfidf(cleaned, tfidfConfig),
    [cleaned, tfidfConfig]
  );

  const categoryCounts = useMemo(() => {
    const m = new Map<string, number>();
    cleaned.forEach((t) => {
      const c = String(t.category || 'Unknown');
      m.set(c, (m.get(c) ?? 0) + 1);
    });
    const total = cleaned.length || 1;
    return Array.from(m.entries())
      .map(([name, count]) => ({ name, count, pct: (count / total) * 100 }))
      .sort((a, b) => b.count - a.count);
  }, [cleaned]);

  const uniqueChannels = useMemo(
    () => new Set(rawTickets.map((t) => String(t.channel || 'Unknown'))).size,
    [rawTickets]
  );

  const deliverableCtx: DeliverableContext = useMemo(
    () => ({
      sourceName,
      isSynthetic,
      rawTickets,
      cleanedTickets: cleaned,
      cleaningConfig,
      cleaningStats: stats,
      columnSpecs,
      auditDecisions,
      anovaResult,
      chi2Result,
      timeTestResult,
      tfidfConfig,
      tfidfSummary,
      engineeredRows,
      channels,
      categoryCounts,
    }),
    [
      sourceName,
      isSynthetic,
      rawTickets,
      cleaned,
      cleaningConfig,
      stats,
      columnSpecs,
      auditDecisions,
      anovaResult,
      chi2Result,
      timeTestResult,
      tfidfConfig,
      tfidfSummary,
      engineeredRows,
      channels,
      categoryCounts,
    ]
  );

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data ?? [];
        if (rows.length < 5) {
          setUploadError('CSV must contain at least 5 ticket rows with a header.');
          return;
        }
        const keys = Object.keys(rows[0] ?? {});
        const pickKey = (candidates: string[]) =>
          keys.find((k) => candidates.includes(k.toLowerCase().trim()));

        const idKey = pickKey(['ticket_id', 'id', 'ticketid', 'case_id']);
        const subjKey = pickKey(['subject', 'title', 'summary', 'ticket subject']);
        const descKey = pickKey(['description', 'body', 'text', 'message', 'ticket description', 'content']);
        const catKey = pickKey(['category', 'queue', 'department', 'ticket type', 'type', 'issue_type']);
        const prioKey = pickKey(['priority', 'urgency', 'severity']);
        const dateKey = pickKey(['created_at', 'timestamp', 'date', 'date of purchase', 'created']);
        const chKey = pickKey(['channel', 'ticket channel', 'source', 'medium']);

        const mapped: RawTicket[] = rows.slice(0, 5000).map((r, i) => ({
          ...r,
          ticket_id: idKey ? String(r[idKey] ?? `ROW-${i + 1}`) : `ROW-${String(i + 1).padStart(4, '0')}`,
          subject: subjKey ? String(r[subjKey] ?? '') : '',
          description: descKey ? String(r[descKey] ?? '') : '',
          category: catKey ? String(r[catKey] ?? 'General') : 'General',
          priority: prioKey ? String(r[prioKey] ?? 'Medium') : 'Medium',
          created_at: dateKey ? String(r[dateKey] ?? '') : '',
          channel: chKey ? String(r[chKey] ?? 'Web') : 'Web',
          agent_response: String(r.agent_response ?? r['Resolution'] ?? ''),
          resolution_note: String(r.resolution_note ?? ''),
          resolution_time_hrs: r.resolution_time_hrs !== undefined ? Number(r.resolution_time_hrs) || null : null,
          final_escalation_team: String(r.final_escalation_team ?? ''),
          customer_satisfaction_score:
            r.customer_satisfaction_score !== undefined
              ? Number(r.customer_satisfaction_score) || null
              : null,
        }));

        const specs: ColumnAuditSpec[] = keys.map((col) => {
          const role = inferRole(col);
          return {
            column: col,
            type: 'Inferred CSV field',
            meaning: `Imported from ${file.name}`,
            studentQuestion: 'Is this field available strictly when a ticket arrives?',
            trueRole: role,
            reason:
              role === 'leakage'
                ? 'Name suggests post-resolution data — verify before using in modeling.'
                : role === 'target'
                ? 'Likely target label (y).'
                : role === 'identifier'
                ? 'Identifier column — exclude from model features.'
                : 'Appears safe at intake; confirm against your dataset dictionary.',
          };
        });

        setRawTickets(mapped);
        setColumnSpecs(specs);
        setAuditDecisions(buildInitialAuditDecisions(specs));
        setSourceName(file.name);
        setIsSynthetic(false);
        setActiveStep('understanding');
      },
      error: () => {
        setUploadError('Could not parse this CSV file. Check encoding and delimiter.');
      },
    });
    e.target.value = '';
  };

  const handleResetSynthetic = () => {
    setRawTickets(initialSynthetic);
    setColumnSpecs(SYNTHETIC_COLUMN_SPECS);
    setAuditDecisions(buildInitialAuditDecisions(SYNTHETIC_COLUMN_SPECS));
    setSourceName('synthetic_support_tickets_600.csv');
    setIsSynthetic(true);
    setUploadError(null);
  };

  const handleDownloadEngineeredCsv = () => {
    const flat = engineeredRows.map((r) => {
      const ohe: Record<string, unknown> = {};
      channels.forEach((c) => {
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
    downloadTextFile(
      'engineered_features.csv',
      serializeTicketsCsv(flat, flat.length ? Object.keys(flat[0]) : ['ticket_id']),
      'text/csv;charset=utf-8'
    );
  };

  const handleExportZip = async () => {
    setZipping(true);
    try {
      await exportFullZipPackage(deliverableCtx);
    } finally {
      setZipping(false);
    }
  };

  const handleNavigate = (step: StepId) => {
    setActiveStep(step);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeStep) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Mobile sidebar backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static lg:shrink-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <button
            onClick={() => handleNavigate('business')}
            className="text-left cursor-pointer"
          >
            <span className="font-display font-bold text-base tracking-tight text-slate-900 whitespace-nowrap block">
              TicketSense Lab
            </span>
          </button>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="px-2.5 pb-2 text-[11px] font-medium text-slate-400">
            Level 1 — Foundations
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeStep === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate whitespace-nowrap">
                    {item.index}. {item.label}
                  </p>
                  <p className={`text-[11px] truncate ${isActive ? 'text-blue-700/80' : 'text-slate-500'}`}>
                    {item.sub}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2.5 shrink-0 text-xs">
          <div>
            <p className="font-medium text-slate-800 truncate">{sourceName}</p>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {stats.cleanedRows} clean · {stats.rawRows} raw
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleUploadClick}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-md font-medium cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              CSV
            </button>
            {!isSynthetic && (
              <button
                onClick={handleResetSynthetic}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-md font-medium cursor-pointer"
                title="Reset to synthetic dataset"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean 1-line Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                Project 11
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate whitespace-nowrap">
                {activeNav.index}. {activeNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {stats.cleanedRows} tickets · {isSynthetic ? 'Synthetic' : 'Uploaded CSV'}
            </span>
            <button
              onClick={handleExportZip}
              disabled={zipping}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {zipping ? 'Exporting...' : 'Export Zip'}
            </button>
          </div>
        </header>

        {/* Upload error notice (inline, never window.alert) */}
        {uploadError && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between text-xs text-red-800">
            <span>{uploadError}</span>
            <button onClick={() => setUploadError(null)} className="text-red-700 font-medium cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Active Step Canvas */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {activeStep === 'business' && (
            <Step1BusinessProblem
              totalRaw={rawTickets.length}
              categoryCount={categoryCounts.length}
              channelCount={uniqueChannels}
              isSynthetic={isSynthetic}
              sourceName={sourceName}
              onNavigate={handleNavigate}
            />
          )}

          {activeStep === 'understanding' && (
            <Step2DataUnderstanding
              rawTickets={rawTickets}
              analyzedTickets={allAnalyzed}
              columnSpecs={columnSpecs}
              sourceName={sourceName}
              isSynthetic={isSynthetic}
              onUploadClick={handleUploadClick}
              onNavigate={handleNavigate}
            />
          )}

          {activeStep === 'cleaning' && (
            <Step3TextCleaning
              analyzedTickets={allAnalyzed}
              config={cleaningConfig}
              stats={stats}
              onChangeConfig={setCleaningConfig}
              onNavigate={handleNavigate}
            />
          )}

          {activeStep === 'eda' && (
            <Step4EDA tickets={cleaned} onNavigate={handleNavigate} />
          )}

          {activeStep === 'statistics' && (
            <Step5Statistics
              anova={anovaResult}
              chi2={chi2Result}
              timeTest={timeTestResult}
              timeMode={timeMode}
              onChangeTimeMode={setTimeMode}
              onNavigate={handleNavigate}
            />
          )}

          {activeStep === 'features' && (
            <Step6FeatureEngineering
              rows={engineeredRows}
              channels={channels}
              categoryCodeMap={categoryCodeMap}
              tfidfConfig={tfidfConfig}
              tfidfSummary={tfidfSummary}
              onChangeTfidfConfig={setTfidfConfig}
              onDownloadEngineeredCsv={handleDownloadEngineeredCsv}
              onNavigate={handleNavigate}
            />
          )}

          {activeStep === 'leakage' && (
            <Step7LeakageCheck
              columnSpecs={columnSpecs}
              decisions={auditDecisions}
              onChangeDecision={(col, role) =>
                setAuditDecisions((prev) => ({ ...prev, [col]: role }))
              }
              onApplyRecommended={() => setAuditDecisions(buildInitialAuditDecisions(columnSpecs))}
              onResetAudit={() => {
                const blank: Record<string, ColumnRole> = {};
                columnSpecs.forEach((c) => {
                  blank[c.column] = 'arrival_safe';
                });
                setAuditDecisions(blank);
              }}
              onNavigate={handleNavigate}
            />
          )}

          {activeStep === 'deliverables' && <DeliverablesView ctx={deliverableCtx} />}
        </main>

        {/* Quiet minimal footer */}
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span>Project 11 · Customer Support Ticket Intelligence · Level 1 Foundations</span>
          <span>No final NLP model trained in Level 1</span>
        </footer>
      </div>
    </div>
  );
}
