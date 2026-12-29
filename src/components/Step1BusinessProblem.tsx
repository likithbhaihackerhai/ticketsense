import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { StepId } from '../types/ticket';

interface Step1Props {
  totalRaw: number;
  categoryCount: number;
  channelCount: number;
  isSynthetic: boolean;
  sourceName: string;
  onNavigate: (step: StepId) => void;
}

const BUSINESS_QUESTIONS = [
  {
    num: '01',
    question: 'What types of tickets arrive?',
    answer:
      'Incoming customer requests span billing disputes and duplicate charges, technical bugs and outages, account access lockouts, shipping delays, refund requests, and pre-sales product inquiries.',
    metric: '6 distinct department categories',
  },
  {
    num: '02',
    question: 'Who should receive each ticket?',
    answer:
      'Each ticket should route straight to its specialist queue: Billing Operations, Platform Engineering, Identity & Security, Fulfillment & Carrier Claims, Returns Desk, or Customer Advisory.',
    metric: 'Reduces manual triage hops',
  },
  {
    num: '03',
    question: 'What makes a ticket urgent?',
    answer:
      'Operational blockers (entire team locked out, production webhook outages), active billing failures, urgent phrasing, repeated exclamation marks, and concise crisis statements signal higher priority.',
    metric: '4 ordinal urgency tiers (Low → Urgent)',
  },
  {
    num: '04',
    question: 'Which information is available when the ticket arrives?',
    answer:
      'Only intake fields: ticket subject, description text, submission channel, and creation timestamp. Post-resolution notes, agent replies, resolution time, and CSAT scores arrive strictly later.',
    metric: 'Strict arrival-time boundary',
  },
  {
    num: '05',
    question: 'What mistakes would be costly?',
    answer:
      'Misclassifying an Urgent outage or account lockout as Low delays recovery and damages trust. Routing billing disputes to engineering wastes specialist time. Ignoring minority categories hides systemic issues.',
    metric: 'False negatives on Urgent & minority classes',
  },
  {
    num: '06',
    question: 'How will success be measured?',
    answer:
      'In Level 1, success is a verified clean dataset, documented statistical findings, leak-free engineered features, and reproducible notebooks. In Level 2, models will be judged with Macro-F1, per-class Recall, and Confusion Matrices—not accuracy alone.',
    metric: 'Macro-F1 & zero leakage readiness',
  },
];

const JOURNEY = [
  {
    level: 'Level 1',
    title: 'Foundations',
    scope: 'Text cleaning, EDA, statistics, feature engineering, leakage audit',
    active: true,
  },
  {
    level: 'Level 2',
    title: 'Core ML',
    scope: 'TF-IDF baselines, Logistic Regression, Linear SVM, error analysis',
    active: false,
  },
  {
    level: 'Level 3',
    title: 'DL & GenAI',
    scope: 'Embeddings, LSTM/Transformer experiments, grounded support assistant',
    active: false,
  },
  {
    level: 'Level 4',
    title: 'AI Solution',
    scope: 'FastAPI service, agent dashboard, Docker & cloud deployment',
    active: false,
  },
];

export default function Step1BusinessProblem({
  totalRaw,
  categoryCount,
  channelCount,
  isSynthetic,
  sourceName,
  onNavigate,
}: Step1Props) {
  return (
    <div className="space-y-8">
      {/* Header block */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-blue-700 tracking-wide">
            Project 11 · Step 1 of 7 · Level 1 Foundations
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            Understand the Business Problem Before Writing a Model
          </h1>
          <p className="text-[15px] leading-relaxed text-slate-600">
            Before jumping to NLP classifiers or language models, a data scientist must understand
            the incoming ticket text, clean defects carefully, test behavioral hypotheses, engineer
            arrival-time features, and eliminate data leakage.
          </p>
        </div>
        <button
          onClick={() => onNavigate('understanding')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Start Data Understanding
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Dataset snapshot row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Loaded Tickets</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {totalRaw.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {isSynthetic ? 'Synthetic dataset' : sourceName}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Issue Categories</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {categoryCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Imbalanced routing queues</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Intake Channels</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {channelCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Email · Web · Chat · Phone</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Model Scope (Level 1)</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">No ML Yet</p>
          <p className="mt-1 text-xs text-slate-500">Foundations & features only</p>
        </div>
      </div>

      {/* The 6 Core Business Questions */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Six Framing Questions from the Project Guide
          </h2>
          <span className="text-xs text-slate-500">Read before touching the dataset</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {BUSINESS_QUESTIONS.map((item) => (
            <div
              key={item.num}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <p className="text-xs font-mono font-medium text-slate-400">
                  Question {item.num}
                </p>
                <h3 className="text-[15px] font-semibold text-slate-900 leading-snug">
                  {item.question}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.answer}</p>
              </div>
              <p className="text-xs font-medium text-slate-500 pt-3 border-t border-slate-100">
                {item.metric}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Four-level project journey & privacy note */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Project 11 Skill Roadmap
            </h2>
            <span className="text-xs text-slate-500">You are completing Level 1</span>
          </div>
          <div className="divide-y divide-slate-100">
            {JOURNEY.map((stage) => (
              <div
                key={stage.level}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="flex items-baseline gap-3">
                  <span
                    className={`font-mono text-xs font-semibold whitespace-nowrap ${
                      stage.active ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  >
                    {stage.level}
                  </span>
                  <span
                    className={`text-sm font-semibold ${
                      stage.active ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {stage.title}
                  </span>
                  <span className="hidden sm:inline text-slate-300">·</span>
                  <span className="text-sm text-slate-600">{stage.scope}</span>
                </div>
                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    stage.active ? 'text-blue-700' : 'text-slate-400'
                  }`}
                >
                  {stage.active ? 'Active workspace' : 'Next phase'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-base">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>Privacy & Synthetic Data Notice</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Real customer-support conversations often contain names, emails, phone numbers,
              and account IDs. Per the Project Guide, this workspace uses a clearly documented{' '}
              <strong className="font-semibold text-slate-800">anonymized synthetic dataset</strong>{' '}
              by default—or you may upload your own scrubbed CSV.
            </p>
          </div>
          <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
            <p className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              Zero real customer PII included
            </p>
            <p className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              Includes realistic noise & leakage traps
            </p>
            <p className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              Exports 5 runnable Python notebooks
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
