/**
 * Predictive EOL Cadence Engine
 *
 * Statistical cadence analyzer that evaluates historical release-to-EOL support
 * durations (including LTS vs. non-LTS / even-odd parity tracks) to forecast
 * likely EOL cutoff windows for newly released software cycles before official
 * vendor deprecation announcements are published.
 *
 * IMPORTANT: Predicted dates are strictly advisory and are always surfaced as
 * separate metadata (`predictedEol`) so they are never conflated with verified
 * vendor-published EOL dates.
 */

export type ConfidenceTier = "high" | "moderate" | "low";

export type CadenceTrack = "lts" | "standard";

export interface CycleCadenceInput {
  cycle: string;
  release_date?: string | null;
  releaseDate?: string | null;
  eol_date?: string | null;
  eolDate?: string | null;
  support_end?: string | null;
  supportEnd?: string | null;
  latest_version?: string | null;
  latestVersion?: string | null;
}

export interface PredictedEolAdvisory {
  estimatedEolDate: string;
  windowStart: string;
  windowEnd: string;
  estimatedSupportMonths: number;
  medianSupportDays: number;
  stdDevDays: number;
  sampleSize: number;
  track: CadenceTrack;
  confidenceScore: number;
  confidenceTier: ConfidenceTier;
  rationale: string;
  isAdvisory: true;
}

export interface ProductCadenceSummary {
  hasSufficientHistory: boolean;
  sampleSize: number;
  isDualTrack: boolean;
  primaryMedianMonths: number;
  ltsMedianMonths: number | null;
  standardMedianMonths: number | null;
  releaseIntervalMonths: number | null;
  confidenceScore: number;
  confidenceTier: ConfidenceTier;
  cadenceLabel: string;
}

const DAY_MS = 86_400_000;

function parseIsoUtcMs(dateStr: string | null | undefined): number | null {
  if (!dateStr || typeof dateStr !== "string") return null;
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month - 1, day);
  return Number.isNaN(ms) ? null : ms;
}

function formatUtcIsoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function getReleaseDate(c: CycleCadenceInput): string | null {
  return c.release_date ?? c.releaseDate ?? null;
}

function getEolDate(c: CycleCadenceInput): string | null {
  return c.eol_date ?? c.eolDate ?? null;
}

function getLatestVersion(c: CycleCadenceInput): string | null {
  return c.latest_version ?? c.latestVersion ?? null;
}

function extractLeadingMajor(cycle: string): number | null {
  const cleaned = cycle.trim().replace(/^v/i, "");
  const match = cleaned.match(/^(\d+)(?:\.\d+)*$/);
  if (!match) return null;
  return Number(match[1]);
}

/**
 * Determines whether a cycle belongs to an LTS track vs. a standard/interim track,
 * accounting for explicit LTS labels, Ubuntu YY.04 even-year LTS conventions,
 * and well-known even-major LTS ecosystems (Node.js, .NET).
 */
export function classifyCycleTrack(cycleInput: CycleCadenceInput, productSlug = ""): CadenceTrack {
  const cycleText = `${cycleInput.cycle} ${getLatestVersion(cycleInput) ?? ""}`.toLowerCase();
  if (/\blts\b|long-term|\besr\b/.test(cycleText)) {
    return "lts";
  }

  const slug = productSlug.toLowerCase().trim();
  const rawCycle = cycleInput.cycle.trim();

  // Ubuntu YY.04 in even years (20.04, 22.04, 24.04, 26.04) are LTS
  if (slug === "ubuntu" || slug.includes("ubuntu")) {
    const ubuntuMatch = rawCycle.match(/^(\d{2})\.(\d{2})/);
    if (ubuntuMatch) {
      const yr = Number(ubuntuMatch[1]);
      const mo = ubuntuMatch[2];
      return yr % 2 === 0 && mo === "04" ? "lts" : "standard";
    }
  }

  // Known even-major LTS runtimes (Node.js >= 4, .NET >= 6)
  if (
    slug === "nodejs" ||
    slug === "node" ||
    slug === "node.js" ||
    slug === "dotnet" ||
    slug === ".net"
  ) {
    const major = extractLeadingMajor(rawCycle);
    if (major !== null && major >= 4) {
      return major % 2 === 0 ? "lts" : "standard";
    }
  }

  return "standard";
}

function computeMedian(sortedValues: number[]): number {
  const n = sortedValues.length;
  if (n === 0) return 0;
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) return sortedValues[mid]!;
  return (sortedValues[mid - 1]! + sortedValues[mid]!) / 2;
}

function computeStats(durationsDays: number[]): {
  medianDays: number;
  meanDays: number;
  stdDevDays: number;
  cv: number;
} {
  const sorted = [...durationsDays].sort((a, b) => a - b);
  const medianDays = computeMedian(sorted);
  const meanDays = sorted.reduce((acc, v) => acc + v, 0) / sorted.length;
  const variance = sorted.reduce((acc, v) => acc + Math.pow(v - meanDays, 2), 0) / sorted.length;
  const stdDevDays = Math.sqrt(variance);
  const cv = meanDays > 0 ? stdDevDays / meanDays : 1;
  return { medianDays, meanDays, stdDevDays, cv };
}

function scoreConfidence(
  sampleSize: number,
  cv: number,
): {
  score: number;
  tier: ConfidenceTier;
} {
  // Consistency component (0..72 pts): CV <= 0.03 is near-exact vendor clockwork
  const consistencyFactor = Math.max(0, 1 - Math.min(1, cv * 2.2));
  // Sample depth component (0..26 pts): saturates at 5+ historical cycles
  const sampleFactor = Math.min(1, sampleSize / 5);

  const rawScore = Math.round(consistencyFactor * 72 + sampleFactor * 26);
  const score = Math.max(35, Math.min(98, rawScore));

  const tier: ConfidenceTier = score >= 80 ? "high" : score >= 60 ? "moderate" : "low";

  return { score, tier };
}

interface HistoricalSample {
  cycle: string;
  releaseMs: number;
  eolMs: number;
  durationDays: number;
  track: CadenceTrack;
  major: number | null;
}

function extractHistoricalSamples(
  cycles: CycleCadenceInput[],
  productSlug = "",
): HistoricalSample[] {
  const samples: HistoricalSample[] = [];
  for (const c of cycles) {
    const relMs = parseIsoUtcMs(getReleaseDate(c));
    const eolMs = parseIsoUtcMs(getEolDate(c));
    if (relMs === null || eolMs === null) continue;
    const durationDays = Math.round((eolMs - relMs) / DAY_MS);
    // Sanity filter: valid software support lifecycle is at least 45 days and under 25 years
    if (durationDays < 45 || durationDays > 9125) continue;

    samples.push({
      cycle: c.cycle,
      releaseMs: relMs,
      eolMs,
      durationDays,
      track: classifyCycleTrack(c, productSlug),
      major: extractLeadingMajor(c.cycle),
    });
  }

  // Automatic statistical parity detection for products with unmarked even/odd LTS tracks
  const explicitLtsCount = samples.filter((s) => s.track === "lts").length;
  if (explicitLtsCount === 0 && samples.length >= 4) {
    const evenSamples = samples.filter((s) => s.major !== null && s.major % 2 === 0);
    const oddSamples = samples.filter((s) => s.major !== null && s.major % 2 === 1);
    if (evenSamples.length >= 2 && oddSamples.length >= 2) {
      const evenStats = computeStats(evenSamples.map((s) => s.durationDays));
      const oddStats = computeStats(oddSamples.map((s) => s.durationDays));
      // If even majors last > 40% longer than odd majors with low internal variance, treat even as LTS
      if (
        evenStats.medianDays > oddStats.medianDays * 1.4 &&
        evenStats.cv < 0.25 &&
        oddStats.cv < 0.35
      ) {
        for (const s of samples) {
          if (s.major !== null && s.major % 2 === 0) {
            s.track = "lts";
          }
        }
      }
    }
  }

  return samples;
}

/**
 * Predicts an advisory EOL cutoff date and confidence rating for a cycle whose
 * official `eol_date` has not yet been published by the vendor.
 * Returns `null` if the cycle already has a published `eol_date`, lacks a
 * `release_date`, or if historical cadence data is insufficient (< 2 samples).
 */
export function predictCycleEol(
  targetCycle: CycleCadenceInput,
  allProductCycles: CycleCadenceInput[],
  productSlug = "",
): PredictedEolAdvisory | null {
  // Never overwrite or shadow a published vendor EOL date
  if (getEolDate(targetCycle)) return null;

  const targetReleaseMs = parseIsoUtcMs(getReleaseDate(targetCycle));
  if (targetReleaseMs === null) return null;

  const samples = extractHistoricalSamples(allProductCycles, productSlug);
  if (samples.length < 2) return null;

  // Determine target track (explicit or inferred parity)
  let targetTrack = classifyCycleTrack(targetCycle, productSlug);
  if (targetTrack === "standard") {
    const targetMajor = extractLeadingMajor(targetCycle.cycle);
    const inferredLtsMajors = samples.filter((s) => s.track === "lts" && s.major !== null);
    if (
      targetMajor !== null &&
      targetMajor % 2 === 0 &&
      inferredLtsMajors.length >= 2 &&
      inferredLtsMajors.every((s) => s.major! % 2 === 0)
    ) {
      targetTrack = "lts";
    }
  }

  const trackMatches = samples.filter((s) => s.track === targetTrack);
  const activePool = trackMatches.length >= 2 ? trackMatches : samples;
  const effectiveTrack: CadenceTrack = trackMatches.length >= 2 ? targetTrack : "standard";

  const stats = computeStats(activePool.map((s) => s.durationDays));
  const { score, tier } = scoreConfidence(activePool.length, stats.cv);

  // Suppress wildly erratic histories (CV > 0.65) to avoid misleading forecasts
  if (stats.cv > 0.65) return null;

  const medianDaysRounded = Math.round(stats.medianDays);
  const marginDays = Math.max(15, Math.round(stats.stdDevDays));

  const estimatedMs = targetReleaseMs + medianDaysRounded * DAY_MS;
  const windowStartMs = targetReleaseMs + Math.max(30, medianDaysRounded - marginDays) * DAY_MS;
  const windowEndMs = targetReleaseMs + (medianDaysRounded + marginDays) * DAY_MS;

  const estimatedSupportMonths = Math.max(1, Math.round(stats.medianDays / 30.4375));
  const varianceText =
    stats.stdDevDays <= 20
      ? `±${Math.round(stats.stdDevDays)}d variance`
      : `±${Math.max(1, Math.round(stats.stdDevDays / 30.4375))} mo variance`;

  const trackLabel = effectiveTrack === "lts" ? "LTS" : "release";
  const rationale = `Estimated from ${activePool.length} historical ${trackLabel} cycles (~${estimatedSupportMonths} mo median support, ${varianceText}). Advisory forecast until vendor publishes official cutoff.`;

  return {
    estimatedEolDate: formatUtcIsoDate(estimatedMs),
    windowStart: formatUtcIsoDate(windowStartMs),
    windowEnd: formatUtcIsoDate(windowEndMs),
    estimatedSupportMonths,
    medianSupportDays: medianDaysRounded,
    stdDevDays: Math.round(stats.stdDevDays),
    sampleSize: activePool.length,
    track: effectiveTrack,
    confidenceScore: score,
    confidenceTier: tier,
    rationale,
    isAdvisory: true,
  };
}

/**
 * Summarizes the overall vendor release & support cadence for a product
 * across its historical cycles.
 */
export function analyzeProductCadence(
  allProductCycles: CycleCadenceInput[],
  productSlug = "",
): ProductCadenceSummary | null {
  const samples = extractHistoricalSamples(allProductCycles, productSlug);
  if (samples.length < 2) return null;

  const ltsSamples = samples.filter((s) => s.track === "lts");
  const stdSamples = samples.filter((s) => s.track === "standard");
  const isDualTrack = ltsSamples.length >= 2 && stdSamples.length >= 2;

  const primaryPool = ltsSamples.length >= 2 ? ltsSamples : samples;
  const primaryStats = computeStats(primaryPool.map((s) => s.durationDays));
  const { score, tier } = scoreConfidence(primaryPool.length, primaryStats.cv);

  const ltsMedianMonths =
    ltsSamples.length >= 2
      ? Math.round(computeStats(ltsSamples.map((s) => s.durationDays)).medianDays / 30.4375)
      : null;
  const standardMedianMonths =
    stdSamples.length >= 2
      ? Math.round(computeStats(stdSamples.map((s) => s.durationDays)).medianDays / 30.4375)
      : null;

  // Estimate release interval between consecutive cycles
  const releaseTimestamps = allProductCycles
    .map((c) => parseIsoUtcMs(getReleaseDate(c)))
    .filter((ms): ms is number => ms !== null)
    .sort((a, b) => a - b);

  let releaseIntervalMonths: number | null = null;
  if (releaseTimestamps.length >= 3) {
    const gapsDays: number[] = [];
    for (let i = 1; i < releaseTimestamps.length; i++) {
      const gap = (releaseTimestamps[i]! - releaseTimestamps[i - 1]!) / DAY_MS;
      if (gap >= 30 && gap <= 1825) {
        gapsDays.push(gap);
      }
    }
    if (gapsDays.length >= 2) {
      const medianGapDays = computeMedian(gapsDays.sort((a, b) => a - b));
      releaseIntervalMonths = Math.max(1, Math.round(medianGapDays / 30.4375));
    }
  }

  const primaryMedianMonths = Math.max(1, Math.round(primaryStats.medianDays / 30.4375));
  const cadenceLabel = isDualTrack
    ? `${ltsMedianMonths}m LTS / ${standardMedianMonths}m Standard`
    : `${primaryMedianMonths}-Month Support Horizon`;

  return {
    hasSufficientHistory: true,
    sampleSize: samples.length,
    isDualTrack,
    primaryMedianMonths,
    ltsMedianMonths,
    standardMedianMonths,
    releaseIntervalMonths,
    confidenceScore: score,
    confidenceTier: tier,
    cadenceLabel,
  };
}
