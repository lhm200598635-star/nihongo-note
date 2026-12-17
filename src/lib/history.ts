import type { Card, ReviewEvent } from "./cards";

export type ReviewResult = "good" | "again";
export interface ReviewGroups {
  reviewed: Card[];
  again: Card[];
  good: Card[];
}

const DAY = 86_400_000;
const TOKYO_OFFSET = 9 * 3_600_000;
const dayParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The instant at which the current Tokyo calendar day began. */
export function tokyoDayStart(now = new Date()): Date {
  const parts = Object.fromEntries(dayParts.formatToParts(now).map((part) => [part.type, part.value]));
  return new Date(Date.UTC(Number(parts["year"]), Number(parts["month"]) - 1, Number(parts["day"])) - TOKYO_OFFSET);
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
  const byId = new Map(cards.map((card) => [card.id, card]));
  const historicalIds = new Set<string>();
  const latest = new Map<string, { card: Card; result: ReviewResult; reviewedAt: number }>();

  const record = (card: Card, result: ReviewResult, reviewedAt: number | null) => {
    if (reviewedAt === null || reviewedAt >= cutoff + DAY) return;
    if (reviewedAt < cutoff) historicalIds.add(card.id);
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

  return groupsFrom([...latest.values()].filter(({ card }) => historicalIds.has(card.id)));
}
