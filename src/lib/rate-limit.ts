/**
 * Server-side abuse protection:
 * 1) Sliding-window per-IP rate limiting for intake & lead capture
 * 2) Hard daily global USD spend cap ($5.00/day default) for LLM intake calls
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface BucketEntry {
  timestamps: number[];
}

interface SpendState {
  dateKey: string;
  spentUsd: number;
  callCount: number;
}

const ipBuckets = new Map<string, BucketEntry>();

function todayKeyUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

let dailySpend: SpendState = {
  dateKey: todayKeyUtc(),
  spentUsd: 0,
  callCount: 0,
};

export function getDailySpendCapUsd(): number {
  const raw = Number(process.env.LLM_DAILY_SPEND_CAP_USD ?? "5");
  if (!Number.isFinite(raw) || raw <= 0) return 5.0;
  return Math.min(raw, 5.0); // Hard upper ceiling of $5/day per assignment constraint
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now()
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const entry = ipBuckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    ipBuckets.set(key, entry);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  entry.timestamps.push(nowMs);
  ipBuckets.set(key, entry);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - entry.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function canSpendLlmBudget(
  estimatedMaxCallCostUsd: number,
  currentDateKey: string = todayKeyUtc()
): { allowed: boolean; spentUsd: number; capUsd: number } {
  if (dailySpend.dateKey !== currentDateKey) {
    dailySpend = { dateKey: currentDateKey, spentUsd: 0, callCount: 0 };
  }
  const capUsd = getDailySpendCapUsd();
  if (dailySpend.spentUsd + estimatedMaxCallCostUsd > capUsd) {
    return { allowed: false, spentUsd: dailySpend.spentUsd, capUsd };
  }
  return { allowed: true, spentUsd: dailySpend.spentUsd, capUsd };
}

export function recordLlmSpend(
  actualCostUsd: number,
  currentDateKey: string = todayKeyUtc()
): SpendState {
  if (dailySpend.dateKey !== currentDateKey) {
    dailySpend = { dateKey: currentDateKey, spentUsd: 0, callCount: 0 };
  }
  dailySpend.spentUsd += Math.max(0, actualCostUsd);
  dailySpend.callCount += 1;
  return { ...dailySpend };
}

export function getSpendSnapshot(): SpendState & { capUsd: number } {
  const key = todayKeyUtc();
  if (dailySpend.dateKey !== key) {
    dailySpend = { dateKey: key, spentUsd: 0, callCount: 0 };
  }
  return { ...dailySpend, capUsd: getDailySpendCapUsd() };
}

/** Visible helper for unit tests to reset in-memory state cleanly */
export function resetRateLimitAndSpendForTest(): void {
  ipBuckets.clear();
  dailySpend = { dateKey: todayKeyUtc(), spentUsd: 0, callCount: 0 };
}

export function extractClientIp(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}
