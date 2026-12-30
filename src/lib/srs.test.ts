import { describe, expect, it } from "vitest";
import { dailyDraw, nextIntervalDays, review, isDue, reviewDueTime, MASTERED_STAGE, type SrsState } from "./srs";

const now = new Date("2026-01-01T09:00:00Z");
const fresh: SrsState = {
  stage: 0,
  due_at: now.toISOString(),
  correct_count: 0,
  wrong_count: 0,
  last_result: null,
  last_reviewed_at: null,
};
const days = (c: SrsState, from: Date) =>
  Math.round((new Date(c.due_at).getTime() - from.getTime()) / 86_400_000);

describe("spaced repetition by Tokyo calendar day", () => {
  it("advances one step per success", () => {
    let c = fresh;
    const got: number[] = [];
    for (let i = 0; i < 6; i++) {
      c = review(c, "good", now);
      got.push(days(c, now));
    }
    expect(got).toEqual([1, 2, 4, 7, 15, 30]);
    expect(c.stage).toBe(MASTERED_STAGE);
  });
  it.each([0, 1, 2, 3, 4, 5, 6])("matches the displayed interval at stage %i", stage => {
    const saved = review({ ...fresh, stage }, "good", now);
    expect(days(saved, now)).toBe(nextIntervalDays(stage));
    expect(saved.stage).toBe(Math.min(stage + 1, MASTERED_STAGE));
  });
  it("keeps 30-day interval after mastery", () => {
    let c = { ...fresh, stage: 6 };
    c = review(c, "good", now);
    expect(days(c, now)).toBe(30);
  });
  it("resets after every miss and waits one day even on consecutive misses", () => {
    let card = { ...fresh, stage: 6 };
    for (let i = 1; i <= 3; i++) {
      const at = new Date(card.due_at);
      card = review(card, "again", at);
      expect(card).toMatchObject({ stage: 0, wrong_count: i, last_result: "again" });
      expect(days(card, at)).toBe(1);
    }
    const recovered = review(card, "good", now);
    expect(days(recovered, now)).toBe(1);
    expect(days(review(recovered, "good", now), now)).toBe(2);
  });
  it.each(["again", "good"] as const)("opens %s at Tokyo midnight", (result) => {
    const late = new Date("2026-01-01T14:59:59.999Z");
    const card = review(fresh, result, late);
    expect(isDue(card, late)).toBe(false);
    expect(isDue(card, new Date("2026-01-01T15:00:00Z"))).toBe(true);
  });
  it.each([0, 1, 3, 4])("corrects a legacy %i-day miss without modifying history", (offset) => {
    const due_at = new Date(now.getTime() + offset * 86_400_000).toISOString();
    const card = { ...review(fresh, "again", now), due_at };
    expect(reviewDueTime(card)).toBe(now.getTime() + 86_400_000);
    expect(card.due_at).toBe(due_at);
    expect(reviewDueTime({ ...card, due_at: new Date(+now + 1000).toISOString() })).toBe(
      +now + 1000,
    );
  });
  it.each([1, 2, 4, 7, 15, 30, 45])(
    "handles a %i-day saved interval without rewriting it",
    (offset) => {
      const due = new Date(now.getTime() + offset * 86_400_000).toISOString();
      const card = { ...review(fresh, "good", now), due_at: due };
      expect(reviewDueTime(card)).toBe(now.getTime() + offset * 86_400_000);
      expect(card.due_at).toBe(due);
    },
  );
  it("honours deliberate early practice and avoids deriving dates from incomplete history", () => {
    const due = new Date("2026-01-02T01:00:00Z");
    const manual = { ...review(fresh, "good", now), wrong_count: 1, due_at: due.toISOString() };
    expect(isDue(manual, due)).toBe(true);
    expect(isDue({ ...manual, last_reviewed_at: null }, due)).toBe(true);
    expect(isDue({ ...manual, last_reviewed_at: "invalid" }, due)).toBe(true);
  });
});

it("keeps the mastery draw stable within a day", () => {
  expect(dailyDraw("a", 10)).toBe(dailyDraw("a", 10));
  expect(dailyDraw("a", 10)).not.toBe(dailyDraw("a", 11));
});
