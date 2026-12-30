import { nextTokyoDayStart } from "./history";

export const INTERVALS = [1, 3, 7, 14, 30, 60] as const;
export const MASTERED_STAGE = INTERVALS.length;
export const MISS_DAYS = 1;
const DAY = 86_400_000;

export interface SrsState {
  stage: number;
  due_at: string;
  correct_count: number;
  wrong_count: number;
  last_result: "good" | "again" | null;
  last_reviewed_at: string | null;
}

// Only sample already due cards. Keep the draw stable across reloads and devices.
export function dailyDraw(id: string, date: number) {
  let n = date;
  for (const c of id) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}

export function nextIntervalDays(stage: number): number {
  return INTERVALS[Math.max(0, Math.min(stage, MASTERED_STAGE - 1))]!;
}

export function review<T extends SrsState>(card: T, result: "good" | "again", now = new Date()): T {
  if (result === "good") {
    const days = nextIntervalDays(card.stage);
    return {
      ...card,
      stage: Math.min(card.stage + 1, MASTERED_STAGE),
      due_at: new Date(now.getTime() + days * DAY).toISOString(),
      correct_count: card.correct_count + 1,
      last_result: "good",
      last_reviewed_at: now.toISOString(),
    };
  }
  return {
    ...card,
    stage: 0,
    due_at: new Date(now.getTime() + MISS_DAYS * DAY).toISOString(),
    wrong_count: card.wrong_count + 1,
    last_result: "again",
    last_reviewed_at: now.toISOString(),
  };
}

type DueCard = Pick<SrsState, "due_at"> &
  Partial<Pick<SrsState, "last_result" | "last_reviewed_at">>;

export function reviewDueTime(card: DueCard) {
  const due = Date.parse(card.due_at);
  if (!card.last_reviewed_at) return due;
  const last = Date.parse(card.last_reviewed_at);
  if (!Number.isFinite(last)) return due;
  // Translate only legacy automatic misses, preserving manual rescheduling.
  const offset = (due - last) / DAY;
  if (card.last_result === "again" && [0, 1, 3, 4].includes(offset)) return last + MISS_DAYS * DAY;
  return due;
}

export function isDue(card: DueCard, now = new Date()) {
  return reviewDueTime(card) < nextTokyoDayStart(now).getTime();
}

export function isSameDay(iso: string | null, now = new Date()) {
  if (!iso) return false;
  const time = Date.parse(iso);
  const end = nextTokyoDayStart(now).getTime();
  return time >= end - DAY && time < end;
}

export function groupDailyReviews<T extends SrsState>(cards: readonly T[], day = new Date()) {
  const reviewed = cards.filter((card) => isSameDay(card.last_reviewed_at, day));
  return {
    reviewed,
    again: reviewed.filter((card) => card.last_result === "again"),
    good: reviewed.filter((card) => card.last_result === "good"),
  };
}
