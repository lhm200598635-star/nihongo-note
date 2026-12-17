import { describe, expect, it } from "vitest";
import type { Card, ReviewEvent } from "./cards";
import { groupTodayReviews, historicalReviewGroups, nextTokyoDayStart, tokyoDayStart } from "./history";

const now = new Date("2026-12-12T03:00:00.000Z"); // 2026-12-12 12:00 in Tokyo
const cutoff = "2026-12-11T15:00:00.000Z"; // 2026-12-12 00:00 in Tokyo

function card(id: string, lastReviewedAt: string | null, result: Card["last_result"] = null): Card {
  const timestamp = "2026-12-01T00:00:00.000Z";
  return {
    id, word: id, reading: "", meaning: "", example: "", example_zh: "",
    stage: 0, due_at: timestamp, correct_count: 0, wrong_count: 0,
    last_result: result, last_reviewed_at: lastReviewedAt, created_at: timestamp, updated_at: timestamp,
  };
}

function event(cardId: string, reviewedAt: string, result: ReviewEvent["result"]): ReviewEvent {
  return { id: `${cardId}-${reviewedAt}-${result}`, card_id: cardId, reviewed_at: reviewedAt, result };
}

describe("Tokyo review-day boundaries", () => {
  it("splits history and today at Asia/Tokyo midnight, not the device timezone", () => {
    const before = card("零点前", "2026-12-11T14:59:59.999Z", "again");
    const today = card("今日", cutoff, "good");
    const never = card("未学习", null);
    const cards = [before, today, never];

    const history = historicalReviewGroups(cards, [], now);
    const todayGroups = groupTodayReviews(cards, now);

    expect(history.reviewed.map(({ id }) => id)).toEqual(["零点前"]);
    expect(history.again.map(({ id }) => id)).toEqual(["零点前"]);
    expect(todayGroups.reviewed.map(({ id }) => id)).toEqual(["今日"]);
    expect(tokyoDayStart(now).toISOString()).toBe(cutoff);
    expect(nextTokyoDayStart(now).toISOString()).toBe("2026-12-12T15:00:00.000Z");
  });

  it("keeps past words in history and groups them by the latest card or event result", () => {
    const missed = card("重複", "2026-12-12T01:00:00.000Z", "again");
    const remembered = card("旧結果", "2026-12-10T01:00:00.000Z", "again");
    const newToday = card("今日才学习", cutoff, "good");
    const events = [
      event("重複", "2026-12-10T01:00:00.000Z", "again"),
      event("重複", "2026-12-11T01:00:00.000Z", "good"),
      event("旧結果", "2026-12-12T01:00:00.000Z", "good"),
      event("今日才学习", cutoff, "good"),
    ];

    const history = historicalReviewGroups([remembered, missed, newToday, card("未学习", null)], events, now);

    expect(history.reviewed).toHaveLength(2);
    expect(history.good.map(({ id }) => id)).toEqual(["旧結果"]);
    expect(history.again.map(({ id }) => id)).toEqual(["重複"]);
  });

  it("returns an honest empty state when no card has a confirmable past review", () => {
    const history = historicalReviewGroups([
      card("未学习", null),
      card("今日才学习", "2026-12-12T01:00:00.000Z", "good"),
    ], [], now);

    expect(history).toEqual({ reviewed: [], again: [], good: [] });
  });
});
