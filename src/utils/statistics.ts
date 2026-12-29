import type {
  AnovaResult,
  ChiSquareResult,
  CleanedTicket,
  GoodnessOfFitResult,
  NumericSummary,
} from '../types/ticket';

// Lanczos approximation for log(Gamma(z))
function logGamma(z: number): number {
  const p = [
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  let x = 0.99999999999980993;
  const z1 = z - 1;
  for (let i = 0; i < p.length; i++) {
    x += p[i] / (z1 + i + 1);
  }
  const t = z1 + p.length - 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z1 + 0.5) * Math.log(t) - t + Math.log(x);
}

// Regularized lower incomplete gamma P(a, x)
function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  if (x < a + 1) {
    // Series representation
    let sum = 1 / a;
    let del = sum;
    let ap = a;
    for (let n = 1; n <= 160; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-12) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  // Continued fraction for Q(a, x), return 1 - Q
  let b = x + 1 - a;
  let c = 1 / 1e-30;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 160; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = b + an / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-12) break;
  }
  const q = Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
  return Math.max(0, Math.min(1, 1 - q));
}

export function chi2PValue(chi2: number, df: number): number {
  if (df <= 0 || chi2 <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - gammaP(df / 2, chi2 / 2)));
}

// Regularized incomplete beta I_x(a, b) via continued fraction
function betacf(a: number, b: number, x: number): number {
  const maxIter = 200;
  const eps = 1e-12;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < 1e-30) d = 1e-30;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIter; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) break;
  }
  return h;
}

function betaInc(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

export function fDistPValue(fStat: number, df1: number, df2: number): number {
  if (fStat <= 0 || df1 <= 0 || df2 <= 0) return 1;
  const x = df2 / (df2 + df1 * fStat);
  return Math.max(0, Math.min(1, betaInc(df2 / 2, df1 / 2, x)));
}

export function formatPValue(p: number): string {
  if (p < 0.0001) return '< 0.0001';
  if (p < 0.001) return p.toFixed(5);
  return p.toFixed(4);
}

export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function summarizeNumeric(values: number[]): NumericSummary {
  if (values.length === 0) {
    return { count: 0, min: 0, p25: 0, median: 0, mean: 0, p75: 0, p95: 0, max: 0, std: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((s, v) => s + v, 0) / n;
  const variance =
    n > 1 ? sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1) : 0;
  return {
    count: n,
    min: sorted[0],
    p25: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    mean,
    p75: quantile(sorted, 0.75),
    p95: quantile(sorted, 0.95),
    max: sorted[n - 1],
    std: Math.sqrt(variance),
  };
}

export function runOneWayAnova(groupsMap: Map<string, number[]>, orderedLabels?: string[]): AnovaResult {
  const labels = orderedLabels
    ? orderedLabels.filter((l) => (groupsMap.get(l)?.length ?? 0) > 0)
    : Array.from(groupsMap.keys()).filter((l) => (groupsMap.get(l)?.length ?? 0) > 0);

  const k = labels.length;
  const allValues: number[] = [];
  labels.forEach((l) => allValues.push(...(groupsMap.get(l) ?? [])));
  const N = allValues.length;

  if (k < 2 || N <= k) {
    return {
      fStat: 0,
      dfBetween: Math.max(0, k - 1),
      dfWithin: Math.max(0, N - k),
      pValue: 1,
      etaSquared: 0,
      kruskalH: 0,
      kruskalPValue: 1,
      groups: labels.map((label) => {
        const s = summarizeNumeric(groupsMap.get(label) ?? []);
        return { label, n: s.count, mean: s.mean, std: s.std, median: s.median, iqr: s.p75 - s.p25 };
      }),
    };
  }

  const grandMean = allValues.reduce((a, b) => a + b, 0) / N;
  let ssBetween = 0;
  let ssWithin = 0;

  const groups = labels.map((label) => {
    const vals = groupsMap.get(label) ?? [];
    const s = summarizeNumeric(vals);
    ssBetween += vals.length * (s.mean - grandMean) ** 2;
    vals.forEach((v) => {
      ssWithin += (v - s.mean) ** 2;
    });
    return {
      label,
      n: s.count,
      mean: s.mean,
      std: s.std,
      median: s.median,
      iqr: s.p75 - s.p25,
    };
  });

  const dfBetween = k - 1;
  const dfWithin = N - k;
  const msBetween = ssBetween / dfBetween;
  const msWithin = ssWithin / dfWithin;
  const fStat = msWithin > 0 ? msBetween / msWithin : 0;
  const pValue = fDistPValue(fStat, dfBetween, dfWithin);
  const etaSquared = ssBetween + ssWithin > 0 ? ssBetween / (ssBetween + ssWithin) : 0;

  // Kruskal-Wallis H-test (non-parametric robustness check)
  const tagged = labels.flatMap((label) =>
    (groupsMap.get(label) ?? []).map((val) => ({ val, label }))
  );
  tagged.sort((a, b) => a.val - b.val);
  const rankSumMap = new Map<string, number>();
  labels.forEach((l) => rankSumMap.set(l, 0));

  let tieSum = 0;
  let i = 0;
  while (i < tagged.length) {
    let j = i;
    while (j < tagged.length && tagged[j].val === tagged[i].val) j++;
    const avgRank = (i + 1 + j) / 2;
    const t = j - i;
    if (t > 1) tieSum += t ** 3 - t;
    for (let m = i; m < j; m++) {
      rankSumMap.set(tagged[m].label, (rankSumMap.get(tagged[m].label) ?? 0) + avgRank);
    }
    i = j;
  }

  let hRaw = 0;
  labels.forEach((l) => {
    const ni = groupsMap.get(l)?.length ?? 0;
    const ri = rankSumMap.get(l) ?? 0;
    if (ni > 0) hRaw += (ri * ri) / ni;
  });
  hRaw = (12 / (N * (N + 1))) * hRaw - 3 * (N + 1);
  const tieCorrection = 1 - tieSum / (N ** 3 - N);
  const kruskalH = tieCorrection > 0 ? hRaw / tieCorrection : hRaw;
  const kruskalPValue = chi2PValue(kruskalH, dfBetween);

  return { fStat, dfBetween, dfWithin, pValue, etaSquared, kruskalH, kruskalPValue, groups };
}

export function runChiSquareIndependence(
  tickets: CleanedTicket[],
  rowAccessor: (t: CleanedTicket) => string,
  colAccessor: (t: CleanedTicket) => string
): ChiSquareResult {
  const rowCounts = new Map<string, number>();
  const colCounts = new Map<string, number>();
  const cellCounts = new Map<string, number>();

  tickets.forEach((t) => {
    const r = rowAccessor(t) || 'Unknown';
    const c = colAccessor(t) || 'Unknown';
    rowCounts.set(r, (rowCounts.get(r) ?? 0) + 1);
    colCounts.set(c, (colCounts.get(c) ?? 0) + 1);
    const key = `${r}|||${c}`;
    cellCounts.set(key, (cellCounts.get(key) ?? 0) + 1);
  });

  const rowLabels = Array.from(rowCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);
  const colLabels = Array.from(colCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);

  const totalN = tickets.length;
  const rowTotals = rowLabels.map((r) => rowCounts.get(r) ?? 0);
  const colTotals = colLabels.map((c) => colCounts.get(c) ?? 0);

  const observed: number[][] = [];
  const expected: number[][] = [];
  let chi2 = 0;

  rowLabels.forEach((r, ri) => {
    const obsRow: number[] = [];
    const expRow: number[] = [];
    colLabels.forEach((c, ci) => {
      const obs = cellCounts.get(`${r}|||${c}`) ?? 0;
      const exp = totalN > 0 ? (rowTotals[ri] * colTotals[ci]) / totalN : 0;
      obsRow.push(obs);
      expRow.push(exp);
      if (exp > 0) {
        chi2 += ((obs - exp) ** 2) / exp;
      }
    });
    observed.push(obsRow);
    expected.push(expRow);
  });

  const df = Math.max(0, (rowLabels.length - 1) * (colLabels.length - 1));
  const pValue = df > 0 ? chi2PValue(chi2, df) : 1;
  const minDim = Math.min(rowLabels.length - 1, colLabels.length - 1);
  const cramersV = totalN > 0 && minDim > 0 ? Math.sqrt(chi2 / (totalN * minDim)) : 0;

  return { chi2, df, pValue, cramersV, totalN, rowLabels, colLabels, observed, expected, rowTotals, colTotals };
}

export function runTimeVolumeTest(
  tickets: CleanedTicket[],
  mode: 'weekday_weekend' | 'business_offhours' | 'first_second_half'
): GoodnessOfFitResult {
  const dated = tickets.filter((t) => t.createdDate !== null);
  const N = dated.length;
  if (N === 0) {
    return { chi2: 0, df: 1, pValue: 1, groups: [] };
  }

  let labelA = '';
  let labelB = '';
  let countA = 0;
  let countB = 0;
  let propA = 0.5;
  let unitsA = 1;
  let unitsB = 1;
  let unitName = 'day';

  if (mode === 'weekday_weekend') {
    labelA = 'Weekday (Mon–Fri)';
    labelB = 'Weekend (Sat–Sun)';
    propA = 5 / 7;
    unitsA = 5;
    unitsB = 2;
    unitName = 'day of week';
    dated.forEach((t) => {
      const d = t.createdDate!.getUTCDay();
      if (d === 0 || d === 6) countB++;
      else countA++;
    });
  } else if (mode === 'business_offhours') {
    labelA = 'Business Hours (08:00–17:59 UTC)';
    labelB = 'Off-Hours (18:00–07:59 UTC)';
    propA = 10 / 24;
    unitsA = 10;
    unitsB = 14;
    unitName = 'hour of day';
    dated.forEach((t) => {
      const h = t.createdDate!.getUTCHours();
      if (h >= 8 && h < 18) countA++;
      else countB++;
    });
  } else {
    labelA = 'First Half of Period';
    labelB = 'Second Half of Period';
    propA = 0.5;
    unitsA = 1;
    unitsB = 1;
    unitName = 'half';
    const times = dated.map((t) => t.createdDate!.getTime()).sort((a, b) => a - b);
    const mid = (times[0] + times[times.length - 1]) / 2;
    dated.forEach((t) => {
      if (t.createdDate!.getTime() <= mid) countA++;
      else countB++;
    });
  }

  const expA = N * propA;
  const expB = N * (1 - propA);
  const chi2 =
    (expA > 0 ? (countA - expA) ** 2 / expA : 0) +
    (expB > 0 ? (countB - expB) ** 2 / expB : 0);
  const pValue = chi2PValue(chi2, 1);

  return {
    chi2,
    df: 1,
    pValue,
    groups: [
      {
        label: labelA,
        observed: countA,
        expected: expA,
        rateLabel: `per ${unitName}`,
        rateObserved: countA / unitsA,
        rateExpected: expA / unitsA,
      },
      {
        label: labelB,
        observed: countB,
        expected: expB,
        rateLabel: `per ${unitName}`,
        rateObserved: countB / unitsB,
        rateExpected: expB / unitsB,
      },
    ],
  };
}
