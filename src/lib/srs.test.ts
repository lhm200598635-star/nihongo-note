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
  it("forgetting resets to stage 0, due now, counts a mistake", () => {
    const c = review({ ...fresh, stage: 4 }, "again", now);
    expect(c.stage).toBe(0);
    expect(c.wrong_count).toBe(1);
    expect(isDue(c, now)).toBe(true);
  });
  it("a card due tomorrow is not due today", () => {
    expect(isDue(review(fresh, "good", now), now)).toBe(false);
  });
});
