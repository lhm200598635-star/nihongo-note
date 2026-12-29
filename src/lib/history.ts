import type { Card, ReviewEvent } from "./cards";

export type ReviewResult = "good" | "again";
export interface ReviewGroups {
  reviewed: Card[];
  again: Card[];
  good: Card[];
}

const DAY = 86_400_000;
const TOKYO_OFFSET = 9 * 3_600_000;

/** The instant at which the current Tokyo calendar day began. */
export function tokyoDayStart(now = new Date()): Date {
  // Japan uses UTC+09 all year. This also keeps per-card due checks inexpensive.
  return new Date(Math.floor((now.getTime() + TOKYO_OFFSET) / DAY) * DAY - TOKYO_OFFSET);
}

export function nextTokyoDayStart(now = new Date()): Date {
  return new Date(tokyoDayStart(now).getTime() + DAY);
}

function timestamp(value: string | null): number | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function groupsFrom(entries: { card: Card; result: ReviewResult; reviewedAt: number }[]): ReviewGroups {
  entries.sort((left, right) => right.reviewedAt - left.reviewedAt || left.card.id.localeCompare(right.card.id));
  const reviewed = entries.map(({ card }) => card);
  return {
    reviewed,
    again: entries.filter(({ result }) => result === "again").map(({ card }) => card),
    good: entries.filter(({ result }) => result === "good").map(({ card }) => card),
  };
}

/** Today means the same Asia/Tokyo calendar day used by the historical cutoff. */
export function groupTodayReviews(cards: readonly Card[], now = new Date()): ReviewGroups {
  const start = tokyoDayStart(now).getTime();
  const end = start + DAY;
  const entries = cards.flatMap((card) => {
    const reviewedAt = timestamp(card.last_reviewed_at);
    if (reviewedAt === null || reviewedAt < start || reviewedAt >= end || !card.last_result) return [];
    return [{ card, result: card.last_result, reviewedAt }];
  });
  return groupsFrom(entries);
}

/** Group words studied before today by their latest saved answer. */
export function historicalReviewGroups(
  cards: readonly Card[],
  events: readonly ReviewEvent[],
  now = new Date(),
): ReviewGroups {
  const cutoff = tokyoDayStart(now).getTime();
  // Exclude by ID before selecting the latest historical answer. Either snapshot
  // can arrive first when a second device submits a review.
  const excluded = new Set<string>();
  for (const card of cards) {
    if ((timestamp(card.last_reviewed_at) ?? -Infinity) >= cutoff) excluded.add(card.id);
  }
  const byId = new Map(cards.map((card) => [card.id, card]));

  const latest = new Map<string, { card: Card; result: ReviewResult; reviewedAt: number }>();

  const record = (card: Card, result: ReviewResult, reviewedAt: number | null) => {
    if (reviewedAt === null || excluded.has(card.id)) return;
    if (reviewedAt >= cutoff) {
      if (reviewedAt < cutoff + DAY) {
        excluded.add(card.id);
        latest.delete(card.id);
      }
      return;
    }
    const current = latest.get(card.id);
    if (!current || reviewedAt >= current.reviewedAt) {
      latest.set(card.id, { card, result, reviewedAt });
    }
  };

  for (const card of cards) {
    if (card.last_result) record(card, card.last_result, timestamp(card.last_reviewed_at));
  }

  for (const event of events) {
    const card = byId.get(event.card_id);
    if (card) record(card, event.result, timestamp(event.reviewed_at));
  }

  return groupsFrom([...latest.values()]);
}
