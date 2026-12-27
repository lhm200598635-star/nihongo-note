import { z } from "zod";
import type { SrsState } from "./srs";

export interface Card extends SrsState {
  id: string;
  word: string;
  reading: string;
  meaning: string;
  example: string;
  example_zh: string;
  created_at: string;
  updated_at: string;
}

export type CardInput = Pick<Card, "word" | "reading" | "meaning" | "example" | "example_zh">;

export interface ReviewEvent {
  id: string;
  card_id: string;
  result: "good" | "again";
  reviewed_at: string;
}

export const cardInputSchema = z.object({
  word: z.string().trim().min(1).max(200),
  reading: z.string().trim().max(200).default(""),
  meaning: z.string().trim().max(500).default(""),
  example: z.string().trim().max(1000).default(""),
  example_zh: z.string().trim().max(1000).default(""),
});

const srsSchema = z.object({
  stage: z.number().int().min(0).max(6),
  due_at: z.string(),
  correct_count: z.number().int().min(0),
  wrong_count: z.number().int().min(0),
  last_result: z.enum(["good", "again"]).nullable(),
  last_reviewed_at: z.string().nullable(),
}).partial();

export type ImportedCard = CardInput & Partial<SrsState>;

export const PICTURE_COUNT = 563;

// Append a small versioned note to each private card. The public app only
// knows how to render indices in the bundled illustrations, never a personal word list.
export type Picture = readonly [caption: string, first: number, ...rest: number[]];

export function splitPicture(value: string): {
  text: string;
  note: string;
  picture?: Picture;
} {
  const plain = { text: value, note: "" };
  const match = /(?:^|\r?\n)【配图1】(\d{1,3}(?:,\d{1,3}){0,2}) ([^\r\n]{1,64})$/u.exec(value);
  if (!match || !match[1] || !match[2]?.trim()) return plain;
  const [first, ...rest] = match[1].split(",").map(Number);
  if (first === undefined || first >= PICTURE_COUNT || rest.some((id) => id >= PICTURE_COUNT))
    return plain;
  return {
    text: value.slice(0, match.index),
    note: match[0].trimStart(),
    picture: [match[2].trim(), first, ...rest],
  };
}

export function preservePicture(value: string, original?: Pick<Card, "word" | "example_zh"> | null, word?: string) {
  const { note } = splitPicture(original?.example_zh ?? "");
  if (!note || word?.trim() !== original?.word.trim()) return value;
  return [value.trim(), note].filter(Boolean).join("\n");
}

export function splitExampleReading(example: string) {
  const match = /\r?\n【假名】([^\r\n]*)$/.exec(example);
  return match
    ? { text: example.slice(0, match.index).trimEnd(), reading: match[1]?.trim() ?? "" }
    : { text: example, reading: "" };
}

/** Parses JSON (array, or {cards:[...]}) or pipe-separated lines: word|reading|中文|例句|翻译 */
export function parseImport(text: string): ImportedCard[] {
  const t = text.trim();
  if (!t) return [];
  if (t.startsWith("[") || t.startsWith("{")) {
    const raw: unknown = JSON.parse(t);
    const list = Array.isArray(raw) ? raw : (raw as { cards?: unknown }).cards;
    if (!Array.isArray(list)) throw new Error("JSON 中没有找到 cards 数组");
    return list.map((item) => {
      const srs = Object.fromEntries(Object.entries(srsSchema.parse(item)).filter(([, v]) => v !== undefined)) as Partial<SrsState>;
      return { ...srs, ...cardInputSchema.parse(item) };
    });
  }
  return t.split(/\r?\n/).filter((l) => l.trim()).map((line) => {
    const [word = "", reading = "", meaning = "", example = "", example_zh = ""] = line.split("|");
    return cardInputSchema.parse({ word, reading, meaning, example, example_zh });
  });
}

export function cardKey(c: Pick<CardInput, "word" | "reading">) {
  return `${c.word.trim()}|${c.reading.trim()}`;
}

export const CARD_PAGE_SIZE = 50;
