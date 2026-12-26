import { nextTokyoDayStart } from "./history";

/** The sixth consecutive successful recall still counts as mastery. */
export const MASTERED_STAGE = 6;
export const MIN_GOOD_DAYS = 15;
export const MASTERED_DAYS = 30;
export const FIRST_MISS_DAYS = 3;
export const REPEAT_MISS_DAYS = 4;
const DAY = 86_400_000;

export interface SrsState {
  stage: number;
  due_at: string;
  correct_count: number;
  wrong_count: number;
  last_result: "good" | "again" | null;
  last_reviewed_at: string | null;
}

export function nextIntervalDays(stage: number): number {
  return stage + 1 >= MASTERED_STAGE ? MASTERED_DAYS : MIN_GOOD_DAYS;
}

export function missedIntervalDays(card: Pick<SrsState, "last_result">) {
  return card.last_result === "again" ? REPEAT_MISS_DAYS : FIRST_MISS_DAYS;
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
    due_at: new Date(now.getTime() + missedIntervalDays(card) * DAY).toISOString(),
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
  if (card.last_result === "good") {
    // Older clients wrote exact 1/2/4/7-day offsets. Defer those schedules
    // on read, without rewriting history or overriding manual reschedules.
    const elapsed = (due - last) / DAY;
    return elapsed <= 0 || [1, 2, 4, 7].includes(elapsed) ? last + MIN_GOOD_DAYS * DAY : due;
  }
  if (card.last_result !== "again") return due;
  // Older clients scheduled a miss at the instant of the answer. Keep later
  // schedules intact, including an explicit "加入今日复习" from the mistakes page.
  return due <= last ? last + FIRST_MISS_DAYS * DAY : due;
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
