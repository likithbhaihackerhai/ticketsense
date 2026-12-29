import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, FileCode2, FileText, FolderArchive } from 'lucide-react';
import type { DeliverableContext } from '../utils/deliverables';
import {
  downloadTextFile,
  exportFullZipPackage,
  generateNotebooks,
  generateReports,
  serializeTicketsCsv,
} from '../utils/deliverables';

interface DeliverablesViewProps {
  ctx: DeliverableContext;
}

const VIVA_QA = [
  {
    q: 'Why is ticket classification an NLP problem?',
    a: 'Incoming customer tickets consist of unstructured natural-language subject lines and descriptions containing intent, errors, negation, and urgency. Standard tabular models cannot read raw free text without NLP preprocessing and vectorization.',
  },
  {
    q: 'What is tokenization?',
    a: 'Tokenization splits raw ticket text into smaller discrete units (words or subwords called tokens) so we can count frequencies, inspect vocabulary, filter filler stopwords, and compute TF-IDF weights.',
  },
  {
    q: 'Why should "not" sometimes be preserved during text cleaning?',
    a: 'Because negation flips meaning. Removing "not" turns "I did not receive my refund" into "receive refund", reversing customer intent for billing, delivery, and login failure tickets.',
  },
  {
    q: 'What is TF-IDF?',
    a: 'Term Frequency–Inverse Document Frequency weights words higher when they appear often inside a specific ticket but rarely across the entire ticket corpus—surfacing distinctive issue terms like "webhook", "2fa", or "vat" over generic words like "help".',
  },
  {
    q: 'What is an n-gram?',
    a: 'An n-gram is a contiguous sequence of n tokens. Unigrams capture single words ("refund"); bigrams capture short two-word phrases ("not received", "charged twice", "password reset") that preserve crucial context.',
  },
  {
    q: 'Why can accuracy be misleading with imbalanced ticket categories?',
    a: 'When one queue dominates (e.g., 28% Billing vs 5% Product Inquiry), a model that ignores small categories still scores deceptively high overall accuracy. Macro-F1 averages F1 equally across every class so minority queues count just as much.',
  },
  {
    q: 'What is data leakage in ticket classification?',
    a: 'Data leakage occurs when future or post-resolution information—such as agent replies, closure notes, resolution time, or CSAT surveys—is fed into a routing model that only sees intake fields in real production.',
  },
];

export default function DeliverablesView({ ctx }: DeliverablesViewProps) {
  const [previewKey, setPreviewKey] = useState<string>('01_data_understanding.ipynb');
  const [openViva, setOpenViva] = useState<number | null>(0);
  const [zipBusy, setZipBusy] = useState(false);

  const notebooks = useMemo(() => generateNotebooks(ctx), [ctx]);
  const reports = useMemo(() => generateReports(ctx), [ctx]);

  const handleDownloadAllZip = async () => {
    setZipBusy(true);
    try {
      await exportFullZipPackage(ctx);
    } finally {
      setZipBusy(false);
    }
  };

  const handleDownloadCsv = (type: 'raw' | 'cleaned' | 'engineered') => {
    if (type === 'raw') {
      const cols = Array.from(new Set(ctx.rawTickets.flatMap((r) => Object.keys(r))));
      downloadTextFile(
        'support_tickets_raw.csv',
        serializeTicketsCsv(ctx.rawTickets as Record<string, unknown>[], cols),
        'text/csv;charset=utf-8'
      );
    } else if (type === 'cleaned') {
      const cols = [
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
      downloadTextFile(
        'support_tickets_cleaned.csv',
        serializeTicketsCsv(ctx.cleanedTickets as unknown as Record<string, unknown>[], cols),
        'text/csv;charset=utf-8'
      );
    } else {
      const flat = ctx.engineeredRows.map((r) => {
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
      downloadTextFile(
        'engineered_features.csv',
        serializeTicketsCsv(flat, flat.length ? Object.keys(flat[0]) : ['ticket_id']),
        'text/csv;charset=utf-8'
      );
    }
  };

  const previewContent = notebooks[previewKey] ?? reports[previewKey] ?? '';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-blue-700 tracking-wide">
            Level 1 Submission Pack · All Deliverables Ready
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Download Notebooks, Reports & Datasets
          </h1>
          <p className="text-[15px] text-slate-600">
            Exports match the exact Level 1 Deliverables checklist and folder structure in the
            Project 11 Student Guide. No final NLP model is included.
          </p>
        </div>
        <button
          onClick={handleDownloadAllZip}
          disabled={zipBusy}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <FolderArchive className="w-4 h-4" />
          {zipBusy ? 'Building Zip...' : 'Download Full Project Zip'}
        </button>
      </div>

      {/* Deliverables Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 5 Jupyter Notebooks */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
            <FileCode2 className="w-4 h-4 text-blue-700" />
            <span>5 Jupyter Notebooks (.ipynb)</span>
          </div>
          <div className="divide-y divide-slate-100">
            {Object.keys(notebooks).map((name) => (
              <div key={name} className="py-2.5 flex items-center justify-between gap-2">
                <button
                  onClick={() => setPreviewKey(name)}
                  className={`text-left font-mono text-xs truncate cursor-pointer ${
                    previewKey === name ? 'text-blue-700 font-semibold' : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {name}
                </button>
                <button
                  onClick={() => downloadTextFile(name, notebooks[name], 'application/json')}
                  className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-50 rounded-md cursor-pointer shrink-0"
                  aria-label={`Download ${name}`}
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 4 Markdown Reports + README */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
            <FileText className="w-4 h-4 text-teal-700" />
            <span>Reports & Documentation (.md)</span>
          </div>
          <div className="divide-y divide-slate-100">
            {Object.keys(reports).map((name) => (
              <div key={name} className="py-2.5 flex items-center justify-between gap-2">
                <button
                  onClick={() => setPreviewKey(name)}
                  className={`text-left font-mono text-xs truncate cursor-pointer ${
                    previewKey === name ? 'text-blue-700 font-semibold' : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {name}
                </button>
                <button
                  onClick={() => downloadTextFile(name, reports[name], 'text/markdown;charset=utf-8')}
                  className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-50 rounded-md cursor-pointer shrink-0"
                  aria-label={`Download ${name}`}
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* CSV Datasets */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
            <Download className="w-4 h-4 text-slate-700" />
            <span>Datasets (.csv)</span>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-slate-800">support_tickets_raw.csv</p>
                <p className="text-[11px] text-slate-500">{ctx.rawTickets.length} rows (with defects)</p>
              </div>
              <button
                onClick={() => handleDownloadCsv('raw')}
                className="px-2.5 py-1 border border-slate-300 hover:bg-slate-50 rounded-md text-slate-700 cursor-pointer shrink-0"
              >
                CSV
              </button>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-slate-800">support_tickets_cleaned.csv</p>
                <p className="text-[11px] text-slate-500">{ctx.cleanedTickets.length} rows (cleaned)</p>
              </div>
              <button
                onClick={() => handleDownloadCsv('cleaned')}
                className="px-2.5 py-1 border border-slate-300 hover:bg-slate-50 rounded-md text-slate-700 cursor-pointer shrink-0"
              >
                CSV
              </button>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-slate-800">engineered_features.csv</p>
                <p className="text-[11px] text-slate-500">Leak-free text, time & OHE features</p>
              </div>
              <button
                onClick={() => handleDownloadCsv('engineered')}
                className="px-2.5 py-1 border border-slate-300 hover:bg-slate-50 rounded-md text-slate-700 cursor-pointer shrink-0"
              >
                CSV
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            Status: <strong>No final NLP model trained</strong> — Level 1 compliant.
          </p>
        </div>
      </div>

      {/* File Preview */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
          <p className="text-xs font-mono font-semibold text-slate-800">
            Preview: {previewKey}
          </p>
          <button
            onClick={() =>
              downloadTextFile(
                previewKey,
                previewContent,
                previewKey.endsWith('.ipynb') ? 'application/json' : 'text/markdown;charset=utf-8'
              )
            }
            className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
          >
            Download file
          </button>
        </div>
        <pre className="p-4 text-[11px] font-mono text-slate-800 bg-slate-50 overflow-x-auto max-h-[300px] leading-relaxed">
          {previewContent}
        </pre>
      </section>

      {/* Level 1 Viva Questions */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Level 1 Viva Preparation (from Project Guide)
          </h2>
          <p className="text-xs text-slate-500">
            Practice answering these evaluator questions before presenting your Level 1 submission
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {VIVA_QA.map((item, idx) => {
            const isOpen = openViva === idx;
            return (
              <div key={item.q} className="py-3">
                <button
                  onClick={() => setOpenViva(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-sm font-medium text-slate-900">{item.q}</span>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-3xl">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
