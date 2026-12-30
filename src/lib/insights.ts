import type { Card, ReviewEvent } from "./cards";
import { tokyoDayStart } from "./history";
import { normalizeWord, definition, type Lexeme } from "./lexeme";

export function lessonDate(note: string) {
  const match = /(?:^|\D)(20\d\d)[年./-](\d{1,2})[月./-](\d{1,2})(?!\d)/.exec(
    note.normalize("NFKC"),
  );
  if (!match) return;
  const date = [match[1], match[2]!.padStart(2, "0"), match[3]!.padStart(2, "0")].join("-");
  const d = new Date(date);
  if (Number.isFinite(+d) && d.toISOString().startsWith(date)) return date;
  return undefined;
}

export function courseDay(card: Card) {
  for (const field of [card.meaning, card.example, card.example_zh]) {
    const note = /【Preply([^】]*)】/i.exec(field)?.[1];
    if (note) return lessonDate(note);
  }
  return undefined;
}

const day = 86400000;
export function retention(cards: readonly Card[], events: readonly ReviewEvent[], now: Date) {
  const byId = new Map(cards.map((c) => [c.id, [] as { time: number; good: boolean }[]]));
  const end = +tokyoDayStart(now) + day;
  function add(id: string, date: string, good: boolean) {
    const time = Date.parse(date);
    if (time >= end - 37 * day && time < end) byId.get(id)?.push({ time, good });
  }
  for (const e of events) add(e.card_id, e.reviewed_at, e.result === "good");
  for (const c of cards) {
    if (c.last_reviewed_at && c.last_result)
      add(c.id, c.last_reviewed_at, c.last_result === "good");
  }
  let total = 0,
    correct = 0;
  for (const entries of byId.values()) {
    entries.sort((a, b) => a.time - b.time);
    let previous = 0,
      remembered = false;
    for (const e of entries) {
      const date = +tokyoDayStart(new Date(e.time));
      // Compare the previous day's final result with the next session's first attempt.
      if (remembered && date - previous === 7 * day && date >= end - 30 * day) {
        total++;
        if (e.good) correct++;
      }
      previous = date;
      remembered = e.good;
    }
  }
  return { total, correct, rate: total ? Math.round((100 * correct) / total) : null };
}

const sound = (s: string) =>
  normalizeWord(s).replace(/[ァ-ヶ]/gu, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
export function sameSound(card: Lexeme, deck: readonly Lexeme[]) {
  const key = sound(card.reading);
  if (!/^[ぁ-んー]+$/.test(key)) return [];
  const seen = new Set([normalizeWord(card.word)]);
  const matches: Lexeme[] = [];
  for (const item of deck) {
    if (sound(item.reading) !== key || seen.has(normalizeWord(item.word))) continue;
    seen.add(normalizeWord(item.word));
    matches.push({ ...item, meaning: definition(item.meaning) });
    if (matches.length === 3) break;
  }
  return matches;
}

export function attendance(cards: readonly Card[], events: readonly ReviewEvent[], now: Date) {
  const today = +tokyoDayStart(now);
  const days = new Set<number>();
  const ids = new Set(cards.map((c) => c.id));
  function record(value: string) {
    const date = +tokyoDayStart(new Date(value));
    if (date <= today) days.add(date);
  }
  for (const c of cards) if (c.last_reviewed_at && c.last_result) record(c.last_reviewed_at);
  for (const event of events) if (ids.has(event.card_id)) record(event.reviewed_at);
  const checked = days.has(today);
  let streak = 0;
  for (let t = checked ? today : today - day; days.has(t); t -= day) streak++;
  let longest = 0;
  for (const start of days) {
    if (days.has(start - day)) continue;
    let n = 1;
    while (days.has(start + n * day)) n++;
    longest = Math.max(longest, n);
  }
  return { days, checked, streak, longest, today };
}
