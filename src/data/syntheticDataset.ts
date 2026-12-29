import type { ColumnAuditSpec, RawTicket } from '../types/ticket';

// Seeded Mulberry32 PRNG for reproducible synthetic data
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(rng: () => number, items: { value: T; weight: number }[]): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

interface TemplatePack {
  subjects: string[];
  bodies: string[];
  channelWeights: { value: string; weight: number }[];
  priorityWeights: { value: string; weight: number }[];
  escalationTeam: string;
  agentResponses: string[];
  resolutionNotes: string[];
  resHoursRange: [number, number];
  csatRange: [number, number];
}

const TEMPLATES: Record<string, TemplatePack> = {
  'Billing & Payments': {
    subjects: [
      'Charged twice on my monthly invoice',
      'Payment did not go through at checkout',
      'Invoice shows incorrect tax amount',
      'Unexpected renewal fee on card statement',
      'Unable to update billing credit card',
      'Need itemized receipt for accounting',
      'Subscription upgraded without confirmation',
      'Late fee applied incorrectly',
    ],
    bodies: [
      'I noticed two identical charges of $49.00 on my statement from yesterday. I did not authorize a second payment. Can you check the invoice and reverse the duplicate charge?',
      'My card payment was declined even though my bank confirmed the funds are available. Please verify why the billing gateway rejected this transaction and help me complete renewal.',
      'The PDF invoice for last month includes an extra charge I cannot recognize. I have not changed my plan tier since January, so please send a corrected invoice immediately!',
      'I canceled auto-renewal last week, yet my card was still charged today. I did not receive a reminder email prior to billing. Please investigate this urgently.',
      'Trying to add a new Visa card in the billing portal fails with no error message. My current card expires tomorrow and I do not want my team account suspended.',
      'Our finance team needs an updated billing receipt showing VAT ID and company address for our quarterly audit. The downloadable copy does not include those fields.',
    ],
    channelWeights: [
      { value: 'Email', weight: 46 },
      { value: 'Web Portal', weight: 30 },
      { value: 'Live Chat', weight: 12 },
      { value: 'Phone', weight: 12 },
    ],
    priorityWeights: [
      { value: 'Low', weight: 15 },
      { value: 'Medium', weight: 38 },
      { value: 'High', weight: 32 },
      { value: 'Urgent', weight: 15 },
    ],
    escalationTeam: 'Billing Operations Tier 2',
    agentResponses: [
      'We have reviewed your ledger and issued a reversal for the duplicate charge; funds will settle within 3 to 5 business days.',
      'Your updated invoice has been generated and attached to your billing portal with the correct tax breakdown.',
    ],
    resolutionNotes: [
      'Verified duplicate gateway capture; refunded secondary transaction ID.',
      'Updated billing tax exemption metadata and re-issued PDF invoice.',
    ],
    resHoursRange: [2, 26],
    csatRange: [3, 5],
  },
  'Technical Error': {
    subjects: [
      'Application crashes when exporting CSV report',
      'HTTP 500 error on dashboard analytics page',
      'API webhook stopped delivering payloads',
      'Mobile app freezes after latest update',
      'Search filter returns empty results',
      'SSO sync failing with timeout error',
      'File upload stuck at 99 percent',
    ],
    bodies: [
      'Every time I click Export CSV on the monthly summary view, the browser tab freezes and throws a 500 server error. This worked yesterday before the maintenance window. We cannot complete our client report until this bug is fixed!',
      'Our production integration webhook has not received any events for the past 4 hours. Endpoint health checks return 200 OK from our side, so the issue is not our firewall. Logs show intermittent connection resets.',
      'After updating to the latest mobile release, the screen goes completely blank whenever I open notifications. Reinstalling the app did not solve the crash. Please escalate to engineering.',
      'Filtering records by date range returns zero rows even though data clearly exists for that week. Clearing browser cache and testing in another browser did not help.',
      'Uploading attachments larger than 5MB stalls indefinitely at 99% and never confirms completion. There is no retry button and no error code shown on screen.',
      'Dashboard charts are stuck loading with a spinning indicator for over three minutes. Network inspection shows one endpoint timing out repeatedly. Other colleagues report the exact same outage!',
    ],
    channelWeights: [
      { value: 'Web Portal', weight: 40 },
      { value: 'Email', weight: 28 },
      { value: 'Live Chat', weight: 26 },
      { value: 'Phone', weight: 6 },
    ],
    priorityWeights: [
      { value: 'Low', weight: 8 },
      { value: 'Medium', weight: 26 },
      { value: 'High', weight: 38 },
      { value: 'Urgent', weight: 28 },
    ],
    escalationTeam: 'Platform Engineering SRE',
    agentResponses: [
      'Engineering identified a regression in the export worker and deployed a hotfix. Please refresh and try exporting again.',
      'Webhook delivery queue has been cleared and retries are now succeeding normally.',
    ],
    resolutionNotes: [
      'Patched null-pointer bug in export microservice v4.12.1.',
      'Rotated stale webhook worker connection pool; backlog drained.',
    ],
    resHoursRange: [1, 32],
    csatRange: [2, 5],
  },
  'Account Access': {
    subjects: [
      'Locked out after password reset attempts',
      'Two-factor authentication code not arriving',
      'Cannot log in with company SSO email',
      'Need to restore deleted workspace admin',
      'Verification email link expired immediately',
      'Account shows unauthorized access error',
    ],
    bodies: [
      'I requested a password reset three times today, but the reset email has not arrived in my inbox or spam folder. I cannot access my account before our morning deadline!',
      'My 2FA SMS verification code never arrives on my phone after switching carriers. I am locked out and do not have backup recovery codes saved locally. How can we verify my identity?',
      'Since migrating to SSO login, our entire team receives an invalid assertion error. None of our analysts can sign in right now. This is blocking daily operations!',
      'My account was temporarily suspended after too many login attempts while traveling. I confirm the sign-in attempts were mine. Please unlock the profile as soon as possible.',
      'When clicking the email verification link, it immediately says the token is expired even though I opened it within 30 seconds. I have not been able to complete onboarding.',
    ],
    channelWeights: [
      { value: 'Live Chat', weight: 40 },
      { value: 'Phone', weight: 28 },
      { value: 'Email', weight: 18 },
      { value: 'Web Portal', weight: 14 },
    ],
    priorityWeights: [
      { value: 'Low', weight: 5 },
      { value: 'Medium', weight: 22 },
      { value: 'High', weight: 41 },
      { value: 'Urgent', weight: 32 },
    ],
    escalationTeam: 'Identity & Security Desk',
    agentResponses: [
      'We verified your identity and reset your MFA factor. You can now sign in and enroll your new authenticator app.',
      'Your SSO certificate metadata has been refreshed and your account lock has been cleared.',
    ],
    resolutionNotes: [
      'Completed manual ID verification and cleared failed login lockout flag.',
      'Re-synced IdP SAML metadata fingerprint for tenant.',
    ],
    resHoursRange: [0.5, 10],
    csatRange: [3, 5],
  },
  'Delivery & Shipping': {
    subjects: [
      'Package tracking stuck for five days',
      'Order marked delivered but not received',
      'Wrong item arrived in shipment box',
      'Need to change shipping address before dispatch',
      'Damaged parcel delivered today',
    ],
    bodies: [
      'My tracking number has not updated since leaving the sorting hub five days ago. The estimated delivery date already passed and I need this package before Friday.',
      'Carrier tracking says the parcel was left at the front door at 2:15 PM, but I was home and it was not received. I checked with neighbors and nothing was left there.',
      'I ordered the wireless studio headset, but the box contained a completely different cable accessory. The packing slip inside does not match my order number either.',
      'Please update the delivery address on my pending order before it ships out. The apartment number was accidentally omitted and I do not want it returned to sender.',
      'The outer box arrived crushed and the product inside is cracked. I have not plugged it in for safety reasons. Can you arrange a replacement shipment immediately?',
    ],
    channelWeights: [
      { value: 'Phone', weight: 32 },
      { value: 'Email', weight: 30 },
      { value: 'Live Chat', weight: 24 },
      { value: 'Web Portal', weight: 14 },
    ],
    priorityWeights: [
      { value: 'Low', weight: 16 },
      { value: 'Medium', weight: 42 },
      { value: 'High', weight: 30 },
      { value: 'Urgent', weight: 12 },
    ],
    escalationTeam: 'Fulfillment & Carrier Claims',
    agentResponses: [
      'We filed a trace claim with the carrier and dispatched a complimentary replacement order with expedited shipping.',
      'Your delivery address was updated before warehouse handoff. Updated tracking will follow shortly.',
    ],
    resolutionNotes: [
      'Carrier confirmed mis-scan; replacement order dispatched via priority air.',
      'Updated consignee street address in WMS prior to label print.',
    ],
    resHoursRange: [4, 48],
    csatRange: [2, 5],
  },
  'Refund & Returns': {
    subjects: [
      'Refund not credited after 10 business days',
      'How do I start a warranty return',
      'Return label link is broken',
      'Partial refund issued instead of full amount',
      'Cancel order and request full refund',
    ],
    bodies: [
      'You confirmed my returned package arrived at the warehouse ten business days ago, yet the refund still has not appeared on my original card. Can you provide the refund reference number?',
      'I want to return my recent purchase under the 30-day policy because it does not fit our desk setup. The self-service portal says my order is not eligible, which seems wrong.',
      'Clicking Download Return Label opens a blank PDF page. I cannot drop the item off at the parcel shop without a scannable barcode.',
      'Only half the order value was refunded after I returned both items together in the same box. Please verify the warehouse inspection note and process the remaining balance.',
    ],
    channelWeights: [
      { value: 'Email', weight: 48 },
      { value: 'Web Portal', weight: 26 },
      { value: 'Phone', weight: 16 },
      { value: 'Live Chat', weight: 10 },
    ],
    priorityWeights: [
      { value: 'Low', weight: 22 },
      { value: 'Medium', weight: 48 },
      { value: 'High', weight: 22 },
      { value: 'Urgent', weight: 8 },
    ],
    escalationTeam: 'Returns & Billing Desk',
    agentResponses: [
      'We processed the remaining refund balance today and shared the bank ARN reference number for tracking.',
      'A fresh prepaid return label has been emailed to you with an extended 14-day drop-off window.',
    ],
    resolutionNotes: [
      'Manual adjustment applied after confirming dual SKU warehouse scan.',
      'Regenerated return RMA barcode via carrier API.',
    ],
    resHoursRange: [6, 54],
    csatRange: [3, 5],
  },
  'Product Inquiry': {
    subjects: [
      'Does the Pro plan include API rate limits info',
      'Comparing annual vs monthly pricing',
      'Compatible with Linux and ARM machines?',
      'Bulk discount for academic teams',
    ],
    bodies: [
      'Could you clarify the difference between the Standard and Pro workspace plans regarding data retention and webhook limits? We are evaluating vendors this month.',
      'Is there an educational or non-profit discount available for university student labs? We need around 15 seats for one semester.',
      'Before purchasing, does the desktop sync client support Ubuntu Linux natively or only macOS and Windows?',
    ],
    channelWeights: [
      { value: 'Web Portal', weight: 42 },
      { value: 'Email', weight: 32 },
      { value: 'Live Chat', weight: 20 },
      { value: 'Phone', weight: 6 },
    ],
    priorityWeights: [
      { value: 'Low', weight: 62 },
      { value: 'Medium', weight: 30 },
      { value: 'High', weight: 6 },
      { value: 'Urgent', weight: 2 },
    ],
    escalationTeam: 'Customer Advisory Team',
    agentResponses: [
      'Thanks for reaching out. Pro includes 90-day retention and higher API throughput; I have shared our comparison sheet.',
      'We do offer academic pricing for verified university labs—please share your institutional domain to activate it.',
    ],
    resolutionNotes: [
      'Shared pricing documentation and routed lead to education desk.',
      'Confirmed OS compatibility matrix from knowledge base.',
    ],
    resHoursRange: [2, 36],
    csatRange: [4, 5],
  },
};

const URGENT_PREFIXES = [
  'URGENT: ',
  'ASAP - ',
  'High priority! ',
  'Immediate help needed: ',
  'Critical issue: ',
];

const URGENT_SUFFIXES = [
  ' Please treat this as top priority because our entire team is blocked and waiting on your response right now!!',
  ' This is costing us revenue every hour — please call or escalate to a senior specialist immediately.',
  ' We have already followed every troubleshooting guide twice with zero luck. Can someone jump on this urgently?',
];

const LOW_SHORT_SUFFIXES = ['', ' Thanks.', ' Appreciate the help.'];

const HTML_WRAPPERS = [
  (s: string) => `<p>${s}</p>`,
  (s: string) => `<div><b>Customer note:</b> ${s}<br/><span>Sent from web form</span></div>`,
  (s: string) => `<p>${s.replace(/&/g, '&amp;')}</p><p>Thanks &amp; regards</p>`,
];

// Deliberate class imbalance (realistic customer support distribution)
const CATEGORY_WEIGHTS = [
  { value: 'Billing & Payments', weight: 28 },
  { value: 'Technical Error', weight: 24 },
  { value: 'Delivery & Shipping', weight: 18 },
  { value: 'Account Access', weight: 14 },
  { value: 'Refund & Returns', weight: 11 },
  { value: 'Product Inquiry', weight: 5 }, // minority class (~5%)
];

export const SYNTHETIC_COLUMN_SPECS: ColumnAuditSpec[] = [
  {
    column: 'ticket_id',
    type: 'String (ID)',
    meaning: 'Unique ticket tracking identifier (e.g., TKT-1042)',
    studentQuestion: 'How do we uniquely track and deduplicate a ticket?',
    trueRole: 'identifier',
    reason: 'Unique arbitrary ID carries no generalizable predictive signal and must be dropped from model features.',
  },
  {
    column: 'subject',
    type: 'Text',
    meaning: 'Short summary headline entered by the customer',
    studentQuestion: 'What does the customer mention right away?',
    trueRole: 'arrival_safe',
    reason: 'Available immediately at ticket creation. Primary text input.',
  },
  {
    column: 'description',
    type: 'Text',
    meaning: 'Full message body describing the problem',
    studentQuestion: 'What problem is being reported in detail?',
    trueRole: 'arrival_safe',
    reason: 'Available immediately when the ticket arrives. Primary text input.',
  },
  {
    column: 'category',
    type: 'Categorical (Target)',
    meaning: 'Issue department category (6 classes, imbalanced)',
    studentQuestion: 'Which team should receive this ticket?',
    trueRole: 'target',
    reason: 'This is the routing prediction target (y) — never use it as an input feature when predicting category.',
  },
  {
    column: 'priority',
    type: 'Ordinal Categorical (Target)',
    meaning: 'Urgency level: Low, Medium, High, Urgent',
    studentQuestion: 'Which tickets need faster attention?',
    trueRole: 'target',
    reason: 'Auxiliary prediction target (y). Only usable if predicting category AND priority is assigned before routing at intake.',
  },
  {
    column: 'created_at',
    type: 'Datetime (ISO 8601)',
    meaning: 'Timestamp when the ticket was submitted',
    studentQuestion: 'Are there hourly, daily, or seasonal workload patterns?',
    trueRole: 'arrival_safe',
    reason: 'Known at arrival. Derive hour, day_of_week, is_weekend, and business-hours flags.',
  },
  {
    column: 'channel',
    type: 'Categorical',
    meaning: 'Submission channel: Email, Web Portal, Live Chat, Phone',
    studentQuestion: 'Does intake channel affect issue type or urgency?',
    trueRole: 'arrival_safe',
    reason: 'Known automatically at intake when the customer submits the ticket.',
  },
  {
    column: 'agent_response',
    type: 'Text (Post-Resolution)',
    meaning: 'Reply written by the support agent after reviewing the ticket',
    studentQuestion: 'Wait — does the agent already reply when a ticket first arrives?',
    trueRole: 'leakage',
    reason: 'SEVERE DATA LEAKAGE: Written AFTER an agent reads and classifies the ticket. Directly reveals category and outcome.',
  },
  {
    column: 'resolution_note',
    type: 'Text (Post-Resolution)',
    meaning: 'Internal summary logged after closing the ticket',
    studentQuestion: 'Is this known at ticket creation time?',
    trueRole: 'leakage',
    reason: 'SEVERE DATA LEAKAGE: Only exists after the issue is solved. Contains exact technical/billing resolution terms.',
  },
  {
    column: 'resolution_time_hrs',
    type: 'Float (Post-Resolution)',
    meaning: 'Hours elapsed from creation until ticket closure',
    studentQuestion: 'Can we know how long a ticket took before it is solved?',
    trueRole: 'leakage',
    reason: 'FUTURE LEAKAGE: Directly encodes ticket urgency and complexity after the fact.',
  },
  {
    column: 'final_escalation_team',
    type: 'Categorical (Post-Resolution)',
    meaning: 'Specialist team that ultimately handled the ticket',
    studentQuestion: 'Does this simply copy the target label?',
    trueRole: 'leakage',
    reason: 'TARGET PROXY LEAKAGE: Almost 1-to-1 mapped to category after triage occurs.',
  },
  {
    column: 'customer_satisfaction_score',
    type: 'Integer 1–5 (Post-Resolution)',
    meaning: 'Post-ticket CSAT survey score submitted by customer',
    studentQuestion: 'Has the customer taken the survey before the ticket is solved?',
    trueRole: 'leakage',
    reason: 'FUTURE LEAKAGE: Survey is sent strictly after ticket closure.',
  },
];

export function generateSyntheticTickets(count = 600): RawTicket[] {
  const rng = createRng(202611);
  const tickets: RawTicket[] = [];
  const startMs = new Date('2026-09-01T00:00:00Z').getTime();
  const daysSpan = 90;

  for (let i = 0; i < count; i++) {
    const category = pickWeighted(rng, CATEGORY_WEIGHTS);
    const pack = TEMPLATES[category];
    const priority = pickWeighted(rng, pack.priorityWeights);
    const channel = pickWeighted(rng, pack.channelWeights);

    let subject = pick(rng, pack.subjects);
    let description = pick(rng, pack.bodies);

    // Make urgent/high tickets genuinely longer and more punctuated (so ANOVA has real signal!)
    if (priority === 'Urgent') {
      if (rng() < 0.72) subject = pick(rng, URGENT_PREFIXES) + subject;
      description += pick(rng, URGENT_SUFFIXES);
    } else if (priority === 'High') {
      if (rng() < 0.55) description += ' Please advise on the ETA and next steps as soon as possible!';
    } else if (priority === 'Low') {
      // Slightly more concise
      const firstSentence = description.split('. ')[0];
      if (rng() < 0.55 && firstSentence.length > 35) {
        description = firstSentence + '.' + pick(rng, LOW_SHORT_SUFFIXES);
      }
    }

    // Add realistic timestamps with higher weekday & business-hour volume
    const dayOffset = Math.floor(rng() * daysSpan);
    const baseDate = new Date(startMs + dayOffset * 86400 * 1000);
    const dow = baseDate.getUTCDay();
    // Skip ~42% of weekend rolls and push to weekday for realistic workload pattern
    if ((dow === 0 || dow === 6) && rng() < 0.42) {
      baseDate.setUTCDate(baseDate.getUTCDate() + (dow === 0 ? 1 : 2));
    }
    const isBiz = rng() < 0.72;
    const hour = isBiz ? 8 + Math.floor(rng() * 10) : Math.floor(rng() * 24);
    const minute = Math.floor(rng() * 60);
    baseDate.setUTCHours(hour, minute, 0, 0);

    // Inject intentional data quality defects for Level 1 cleaning
    // 1. Extra whitespace (~11%)
    if (rng() < 0.11) {
      subject = `  ${subject.replace(/ /g, rng() < 0.4 ? '  ' : ' ')}  `;
      description = description.replace('. ', '.   ') + '   ';
    }
    // 2. Mixed / screaming case (~8%)
    if (rng() < 0.08) {
      subject = priority === 'Urgent' ? subject.toUpperCase() : subject.toLowerCase();
    }
    // 3. HTML markup & entities (~9%)
    if (rng() < 0.09) {
      description = pick(rng, HTML_WRAPPERS)(description);
    }
    // 4. Missing subjects (~2.8%) or missing descriptions (~2.2%)
    if (rng() < 0.028) {
      subject = '';
    } else if (rng() < 0.022) {
      description = '';
    }

    // Post-resolution leakage fields
    const [rMin, rMax] = pack.resHoursRange;
    const mult =
      priority === 'Urgent' ? 0.55 : priority === 'High' ? 0.85 : priority === 'Low' ? 1.35 : 1.0;
    const resolution_time_hrs = Number(((rMin + rng() * (rMax - rMin)) * mult).toFixed(1));
    const [cMin, cMax] = pack.csatRange;
    const customer_satisfaction_score =
      rng() < 0.25 ? null : cMin + Math.floor(rng() * (cMax - cMin + 1));

    const ticket: RawTicket = {
      ticket_id: `TKT-${String(1001 + i).padStart(4, '0')}`,
      subject,
      description,
      category,
      priority,
      created_at: baseDate.toISOString(),
      channel,
      agent_response: pick(rng, pack.agentResponses),
      resolution_note: pick(rng, pack.resolutionNotes),
      resolution_time_hrs,
      final_escalation_team: pack.escalationTeam,
      customer_satisfaction_score,
    };

    tickets.push(ticket);
  }

  // Inject 18 exact duplicate ticket submissions (e.g. double-clicks / retries)
  const dupCount = Math.min(18, Math.floor(count * 0.03));
  for (let d = 0; d < dupCount; d++) {
    const srcIdx = Math.floor(rng() * Math.min(tickets.length, 400));
    const src = tickets[srcIdx];
    if (!src.description && !src.subject) continue;
    tickets.push({
      ...src,
      ticket_id: `TKT-${String(1001 + count + d).padStart(4, '0')}`,
      created_at: new Date(new Date(src.created_at).getTime() + 180000).toISOString(),
    });
  }

  return tickets;
}
