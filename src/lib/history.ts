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

/**
 * Latest valid answer for each existing card strictly before Tokyo midnight.
 * Legacy cards contribute only their last stored answer. Events preserve earlier
 * answers from now on; missing older answers are deliberately left unknown.
 */
export function historicalReviewGroups(
  cards: readonly Card[],
  events: readonly ReviewEvent[],
  now = new Date(),
): ReviewGroups {
  const cutoff = tokyoDayStart(now).getTime();
  const byId = new Map(cards.map((card) => [card.id, card]));
  const latest = new Map<string, { card: Card; result: ReviewResult; reviewedAt: number }>();

  for (const card of cards) {
    const reviewedAt = timestamp(card.last_reviewed_at);
    if (reviewedAt === null || reviewedAt >= cutoff || !card.last_result) continue;
    latest.set(card.id, { card, result: card.last_result, reviewedAt });
  }

  for (const event of events) {
    const card = byId.get(event.card_id);
    const reviewedAt = timestamp(event.reviewed_at);
    if (!card || reviewedAt === null || reviewedAt >= cutoff) continue;
    const current = latest.get(card.id);
    if (!current || reviewedAt >= current.reviewedAt) {
      latest.set(card.id, { card, result: event.result, reviewedAt });
    }
  }

  return groupsFrom([...latest.values()]);
}
