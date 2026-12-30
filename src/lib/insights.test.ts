import { expect, it } from "vitest";
import { attendance, retention, sameSound, lessonDate } from "./insights";
import { dailyPlan } from "./study";
import { comparisonsFor } from "./comparisons";
import { phrasesFor } from "./phrases";
import type { Card, ReviewEvent } from "./cards";
const now = new Date("2026-12-31T10:00Z");
const recent = "2026-12-30T15:00Z";
const old = "2026-12-24T05:00Z";
const base: Card = {
  id: "a",
  word: "雨",
  reading: "あめ",
  meaning: "雨",
  example: "",
  example_zh: "",
  last_reviewed_at: recent,
  last_result: "again",
  stage: 0,
  correct_count: 1,
  wrong_count: 1,
  due_at: old,
  created_at: old,
  updated_at: old,
};
function event(time: string, result: "good" | "again" = "good"): ReviewEvent {
  return { id: time, reviewed_at: time, result, card_id: "a" };
}
it("counts misses, deduplicates devices, uses Tokyo midnight and preserves lifetime totals", () => {
  const events = [
    event(old),
    event(recent),
    event(recent),
    event("2026-12-30T14:59Z"),
    event("2026-12-31T16:10Z"),
  ];
  const result = attendance([base], events, now);
  expect(result.days.size).toBe(3);
  expect(result).toMatchObject({ checked: true, streak: 2, longest: 2 });
  expect(attendance([base], events.slice(0, 4), new Date("2027-01-01T02:00Z"))).toMatchObject({
    streak: 2,
    checked: false,
  });
  expect(attendance([base], events.slice(0, 4), new Date("2027-01-02T02:00Z"))).toMatchObject({
    streak: 0,
    longest: 2,
  });
  expect(attendance([], events, now).days.size).toBe(0);
});
it("uses only the first retest seven Tokyo dates later and includes current snapshots", () => {
  const recovered = {
    ...base,
    last_reviewed_at: "2026-12-31T08:00Z",
    last_result: "good" as const,
  };
  expect(retention([recovered], [event(recent, "again"), event(old)], now)).toEqual({
    total: 1,
    correct: 0,
    rate: 0,
  });
  expect(retention([recovered], [event(old)], now).rate).toBe(100);
  expect(retention([base], [event(old), event("2026-12-28T01:00Z")], now).rate).toBeNull();
  expect(retention([base], [event(old, "again")], now).rate).toBeNull();
});
it("makes five distinct buckets, prioritizes recent lessons and excludes future mastery", () => {
  const batch = (name: string, n: number, patch: Partial<Card>) =>
    Array.from({ length: n }, (_, i) => ({ ...base, id: name + i, word: name + i, ...patch }));
  const fresh = { last_result: null, last_reviewed_at: null, wrong_count: 0, correct_count: 0 };
  const deck = [
    ...batch("new", 40, fresh),
    ...batch("older", 8, { ...fresh, meaning: "旧【Preply 2026-11-02 原文】" }),
    ...batch("recent", 8, { ...fresh, example_zh: "例【Preply 2026-12-20 原文】" }),
    ...batch("miss", 12, { last_reviewed_at: old }),
    ...batch("regular", 30, { last_reviewed_at: old, stage: 2, last_result: "good" }),
    ...batch("mastered", 10, { last_reviewed_at: old, stage: 6, last_result: "good" }),
    ...batch("future", 20, {
      last_reviewed_at: old,
      stage: 6,
      last_result: "good",
      due_at: "2027-02-02T01:00Z",
    }),
  ];
  const p = dailyPlan(deck, now, new Set());
  expect([
    p.newCards.length,
    p.course.length,
    p.regular.length,
    p.draw.length,
    p.mistakes.length,
  ]).toEqual([25, 5, 20, 5, 5]);
  expect(p.course.every((c) => c.id.startsWith("recent"))).toBe(true);
  expect(p.draw.every((c) => c.id.startsWith("mastered"))).toBe(true);
  expect(new Set(p.round.map((c) => c.id)).size).toBe(50);
  expect(lessonDate("2026年8月3日")).toBe("2026-08-03");
  expect(lessonDate("2026-02-30")).toBeUndefined();
});
it("compares only shared kana, strips notes and links practical phrases", () => {
  expect(
    sameSound(base, [
      base,
      { ...base, word: "飴", reading: "アメ", meaning: "糖【Preply 原文】..." },
    ]),
  ).toMatchObject([{ word: "飴", meaning: "糖" }]);
  expect(comparisonsFor({ ...base, word: "穏やか" }).map((x) => x.word)).toContain("緩やか");
  expect(phrasesFor("穏やか")).toHaveLength(3);
});

it("offers waiting mistakes before yesterday's most frequent ones", () => {
  const others = Array.from({ length: 10 }, (_, i) => ({
    ...base,
    id: String(i),
    last_reviewed_at: "2026-12-29T01:00Z",
    due_at: "2026-12-30T01:00Z",
    wrong_count: 50,
  }));
  const waiting = { ...base, last_reviewed_at: "2026-12-23T05:00Z" };
  expect(dailyPlan([...others, waiting], now, new Set()).mistakes[0]).toBe(waiting);
});
