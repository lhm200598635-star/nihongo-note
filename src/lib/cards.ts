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

// Private, versioned hints. One h/w per は in the word and example respectively.
// Keep existing source and illustration notes intact beneath the override.
const hints = /(?:^|\r?\n)【辅助1】([hw]*):([hw]*)(?: (\d{4,15}(?:,\d{4,15}){0,2}) ([^\r\n]{1,64}))?$/u;

export function spoken(card: Pick<Card, "example_zh"> & Partial<Pick<Card, "example" | "reading" | "word">>, text: string, field: "word" | "example") {
  const codes = hints.exec(card.example_zh)?.[field === "word" ? 1 : 2];
  let sound = text;
  if (codes && codes.length === text.split("は").length - 1) {
    let index = 0;
    sound = text.replace(/は/g, () => codes[index++] === "w" ? "ワ" : "ハ");
  } else if (codes) {
    return text; // Stale hints must never be applied to another sentence.
  } else if (field === "word" && /^[ぁ-んー]+$/u.test(text)) {
    if (text === "は" && (card.word === "歯" || card.word === "葉" || card.word === "刃")) return "ハ";
    if (/^(こんにちは|こんばんは|では|それでは|わたしは|ぼくは|きょうは|は)$/.test(text))
      return text.slice(0,-1)+"ワ";
    if (/^(はな|はし|はる|はは|はこ|はじめる|はなす|はやい)$/.test(text)) sound = text.replace(/は/g,"ハ");
  } else if (field === "example") {
    // Only match known boundaries. Leave unfamiliar lexical kana to the voice.
    sound = text.replace(/(^|[、。！？\s])(わたし|ぼく|かれ|かのじょ|きょう|あした|きのう|これ|それ|あれ|ここ|そこ|こんにち|こんばん)は/g,"$1$2ワ")
      .replace(/(^|[、。！？\s])(はな|はし|はは)は(?=きれい|しろい|あかい|ながい|げんき|やさしい|どこ|とても)/g,(_,p:string,n:string)=>p+n.replace(/は/g,"ハ")+"ワ");
    const written = card.example?.split("\n")[0];
    if (card.word && card.reading && written?.startsWith(card.word+"は") &&
        sound.startsWith(card.reading+"は") && !card.reading.endsWith("は") && !card.reading.includes("は")) {
      sound = card.reading+"ワ"+sound.slice(card.reading.length+1);
    }
  }
  if (field === "example") {
    sound = sound.replace(/(えき|がっこう|かいしゃ|とうきょう|にほん|うち|くうこう)へ(?=いき|いく|むか|かえ|きま|ようこそ)/g,"$1エ")
      .replace(/を(?=たべ|のみ|よみ|みま|かいま|つか|かきま|ください)/g,"オ")
      .replace(/おなかがあいて/g,"おなかがすいて")
      .replace(/あながひらいた/g,"あながあいた")
      .replace(/(^|[^\d])1人(?![前分称])/g,"$1ひとり")
      .replace(/(^|[^\d])2人(?![前分称])/g,"$1ふたり");
  }
  return sound;
}

export function splitPicture(value: string) {
  const match = hints.exec(value);
  if (!match) return legacyPicture(value);
  const old = legacyPicture(value.slice(0, match.index));
  const note = [old.note, match[0].trimStart()].filter(Boolean).join("\n");
  const [first, ...rest] = match[3]?.split(",").map(Number) ?? [];
  if (!first || !match[4] || [first, ...rest].some(n => n < 2048 || n >= 2 ** 48))
    return { ...old, note };
  const picture: Picture = [match[4], first, ...rest];
  return { text: old.text, note, picture };
}

function legacyPicture(value: string): {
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

export function preservePicture(value: string, original?: (Pick<Card, "word" | "example_zh"> & Partial<Pick<Card, "reading" | "example">>) | null, word?: string, edited?: Pick<Card, "reading" | "example">) {
  const { note } = splitPicture(original?.example_zh ?? "");
  if (!original || !note || word?.trim() !== original.word.trim()) return value;
  const kept = edited ? note.replace(hints, (_, w, e, ids, caption) => {
    const head = edited.reading.trim() === original.reading ? w : "";
    const sentence = edited.example === original.example ? e : "";
    if (!head && !sentence && !ids) return "";
    return "\n【辅助1】" + head + ":" + sentence + (ids ? " " + ids + " " + caption : "");
  }).trim() : note;
  return [value.trim(), kept].filter(Boolean).join("\n");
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
