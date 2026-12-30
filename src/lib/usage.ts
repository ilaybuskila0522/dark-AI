const USAGE_STORAGE_KEY = "drak_daily_usage_v1";
export const USAGE_UPDATED_EVENT = "drak-usage-updated";

export const DAILY_LIMIT_SECONDS = 60 * 60; // 1 hour (3600 seconds)
export const POPUP_INTERVAL_SECONDS = 10 * 60; // 10 minutes (600 seconds)
export const DAILY_REQUEST_LIMIT = 5; // 5 AI requests per day per device

export const RATE_LIMIT_MESSAGE =
  "הגעת למגבלה היומית של 5 בקשות ל-AI להיום. תודה שהשתמשת ב-DRAK — נשמח לראות אותך שוב מחר!";

export interface DailyUsageRecord {
  dateKey: string;
  secondsUsed: number;
  requestsUsed: number;
}

export function getTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function readRecord(): DailyUsageRecord {
  const today = getTodayKey();
  try {
    const raw = window.localStorage.getItem(USAGE_STORAGE_KEY);
    if (!raw) return { dateKey: today, secondsUsed: 0, requestsUsed: 0 };
    const parsed = JSON.parse(raw) as Partial<DailyUsageRecord>;
    if (parsed.dateKey !== today) {
      return { dateKey: today, secondsUsed: 0, requestsUsed: 0 };
    }
    const secs = Number(parsed.secondsUsed);
    const reqs = Number(parsed.requestsUsed);
    return {
      dateKey: today,
      secondsUsed:
        Number.isFinite(secs) && secs >= 0
          ? Math.min(Math.floor(secs), DAILY_LIMIT_SECONDS)
          : 0,
      requestsUsed:
        Number.isFinite(reqs) && reqs >= 0
          ? Math.min(Math.floor(reqs), DAILY_REQUEST_LIMIT)
          : 0,
    };
  } catch {
    return { dateKey: today, secondsUsed: 0, requestsUsed: 0 };
  }
}

function writeRecord(record: DailyUsageRecord, notify: boolean): void {
  try {
    window.localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
  if (notify && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(USAGE_UPDATED_EVENT, { detail: record }));
  }
}

export function loadDailyUsageSeconds(): number {
  return readRecord().secondsUsed;
}

export function saveDailyUsageSeconds(secondsUsed: number): void {
  const current = readRecord();
  writeRecord(
    {
      dateKey: getTodayKey(),
      secondsUsed: Math.max(0, Math.min(Math.floor(secondsUsed), DAILY_LIMIT_SECONDS)),
      requestsUsed: current.requestsUsed,
    },
    false,
  );
}

export function loadDailyRequestsUsed(): number {
  return readRecord().requestsUsed;
}

export function getRemainingRequests(): number {
  return Math.max(0, DAILY_REQUEST_LIMIT - readRecord().requestsUsed);
}

export function hasRemainingRequests(): boolean {
  return readRecord().requestsUsed < DAILY_REQUEST_LIMIT;
}

export function consumeAiRequest(): number {
  const current = readRecord();
  const nextRequests = Math.min(current.requestsUsed + 1, DAILY_REQUEST_LIMIT);
  writeRecord(
    {
      dateKey: getTodayKey(),
      secondsUsed: current.secondsUsed,
      requestsUsed: nextRequests,
    },
    true,
  );
  return nextRequests;
}

export function refundAiRequest(): number {
  const current = readRecord();
  const nextRequests = Math.max(current.requestsUsed - 1, 0);
  writeRecord(
    {
      dateKey: getTodayKey(),
      secondsUsed: current.secondsUsed,
      requestsUsed: nextRequests,
    },
    true,
  );
  return nextRequests;
}

export function formatRemainingTime(remainingSeconds: number): string {
  const clamped = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatTimeUntilMidnight(): string {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (hours > 0) return `${hours} שע׳ ו-${mins} דק׳`;
  return `${Math.max(1, mins)} דק׳`;
}
