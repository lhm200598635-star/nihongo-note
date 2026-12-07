/** Spaced-repetition schedule: days until next review after each successful recall. */
export const INTERVALS_DAYS = [1, 2, 4, 7, 15, 30] as const;
export const MASTERED_STAGE = INTERVALS_DAYS.length; // 6 successes in a row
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
  const i = Math.min(Math.max(stage, 0), INTERVALS_DAYS.length - 1);
  return INTERVALS_DAYS[i] ?? 30;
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
    due_at: now.toISOString(),
    wrong_count: card.wrong_count + 1,
    last_result: "again",
    last_reviewed_at: now.toISOString(),
  };
}

function endOfDay(now: Date) {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function isDue(card: Pick<SrsState, "due_at">, now = new Date()) {
  return new Date(card.due_at).getTime() <= endOfDay(now).getTime();
}

export function isSameDay(iso: string | null, now = new Date()) {
  if (!iso) return false;
  return new Date(iso).toDateString() === now.toDateString();
}

export function groupDailyReviews<T extends SrsState>(cards: readonly T[], day = new Date()) {
  const reviewed = cards.filter((card) => isSameDay(card.last_reviewed_at, day));
  return {
    reviewed,
    again: reviewed.filter((card) => card.last_result === "again"),
    good: reviewed.filter((card) => card.last_result === "good"),
  };
}
