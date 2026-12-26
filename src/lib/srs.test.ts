import { describe, expect, it } from "vitest";
import { review, isDue, reviewDueTime, MASTERED_STAGE, type SrsState } from "./srs";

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
  it("waits at least 15 days on successful recall and 30 days at mastery", () => {
    let c = fresh;
    const got: number[] = [];
    for (let i = 0; i < 6; i++) {
      c = review(c, "good", now);
      got.push(days(c, now));
    }
    expect(got).toEqual([15, 15, 15, 15, 15, 30]);
    expect(c.stage).toBe(MASTERED_STAGE);
  });
  it("keeps 30-day interval after mastery", () => {
    let c = { ...fresh, stage: 6 };
    c = review(c, "good", now);
    expect(days(c, now)).toBe(30);
  });
  it("schedules a miss three Tokyo dates later, then four for consecutive misses", () => {
    const c = review({ ...fresh, stage: 4 }, "again", now);
    expect(c.stage).toBe(0);
    expect(c.wrong_count).toBe(1);
    expect(days(c, now)).toBe(3);
    expect(isDue(c, now)).toBe(false);
    expect(isDue(c, new Date("2026-01-03T14:59:59.999Z"))).toBe(false);
    const thirdDay = new Date("2026-01-03T15:00:00Z");
    expect(isDue(c, thirdDay)).toBe(true);
    const second = review(c, "again", thirdDay);
    expect(second.wrong_count).toBe(2);
    expect(days(second, thirdDay)).toBe(4);
    expect(isDue(second, new Date("2026-01-07T14:59:59.999Z"))).toBe(false);
    expect(isDue(second, new Date("2026-01-07T15:00:00Z"))).toBe(true);
    const third = review(second, "again", new Date(second.due_at));
    expect(days(third, new Date(second.due_at))).toBe(4);
    const recovered = review(third, "good", new Date(third.due_at));
    expect(days(recovered, new Date(third.due_at))).toBe(15);
    expect(
      days(review(recovered, "again", new Date(recovered.due_at)), new Date(recovered.due_at)),
    ).toBe(3);
  });
  it("defers old immediate misses but honours an explicit reschedule from the mistakes page", () => {
    const legacy = { ...fresh, last_result: "again" as const, last_reviewed_at: fresh.due_at };
    const tomorrow = new Date("2026-01-02T01:00:00Z");
    expect(isDue(legacy, tomorrow)).toBe(false);
    expect(isDue(legacy, new Date("2026-01-04T01:00:00Z"))).toBe(true);
    expect(isDue({ ...legacy, due_at: tomorrow.toISOString() }, tomorrow)).toBe(true);
  });
  it("opens a good card at the start of the fifteenth Tokyo date, even near midnight", () => {
    const late = new Date("2026-01-01T14:59:59.999Z");
    const card = review(fresh, "good", late);
    expect(isDue(card, new Date("2026-01-03T15:00:00Z"))).toBe(false);
    expect(isDue(card, new Date("2026-01-15T14:59:59.999Z"))).toBe(false);
    expect(isDue(card, new Date("2026-01-15T15:00:00Z"))).toBe(true);
  });
  it.each([1, 2, 4, 7, 15, 30, 45])(
    "handles a %i-day saved interval without rewriting it",
    (offset) => {
      const due = new Date(now.getTime() + offset * 86_400_000).toISOString();
      const card = { ...review(fresh, "good", now), due_at: due };
      expect(reviewDueTime(card)).toBe(now.getTime() + Math.max(15, offset) * 86_400_000);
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
