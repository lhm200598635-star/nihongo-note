import { describe, expect, it } from "vitest";
import { review, isDue, MASTERED_STAGE, type SrsState } from "./srs";

const now = new Date("2026-01-01T09:00:00Z");
const fresh: SrsState = { stage: 0, due_at: now.toISOString(), correct_count: 0, wrong_count: 0, last_result: null, last_reviewed_at: null };
const days = (c: SrsState, from: Date) => Math.round((new Date(c.due_at).getTime() - from.getTime()) / 86_400_000);

describe("spaced repetition 1/2/4/7/15/30", () => {
  it("schedules successive correct reviews at 1,2,4,7,15,30 days", () => {
    let c = fresh;
    const got: number[] = [];
    for (let i = 0; i < 6; i++) { c = review(c, "good", now); got.push(days(c, now)); }
    expect(got).toEqual([1, 2, 4, 7, 15, 30]);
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
    expect(days(recovered, new Date(third.due_at))).toBe(1);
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
  it("a card due tomorrow is not due today", () => {
    expect(isDue(review(fresh, "good", now), now)).toBe(false);
  });
});
