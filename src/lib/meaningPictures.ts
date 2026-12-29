import { cardArt } from "./cardArt";
import rows from "./data/picture-meanings.tsv?raw";
import { splitPicture, type Card, type Picture } from "./cards";
import { definition, normalizeWord, type Lexeme } from "./lexeme";
import { basePictureWord, pictureKey } from "./pictureForms";
import { pictureSense } from "./pictureSense";

const byWord = new Map<string, Picture>();
const byDefinition = new Map<string, Picture>();
const otherSenses = new Map<string, Set<Picture>>();

for (const row of rows.trim().split("\n")) {
  const [id, names, translations, caption = ""] = row.split("\t");
  if (!id || !names || !translations) continue;
  const picture: Picture = [caption, Number(id)];
  for (const word of names.split(",")) {
    const key = pictureKey(word);
    byWord.set(key, picture);
    const colon = key.indexOf(":");
    if (colon < 0) continue;
    const plain = key.slice(0, colon);
    const senses = otherSenses.get(plain) ?? new Set<Picture>();
    senses.add(picture);
    otherSenses.set(plain, senses);
  }
  for (const phrase of translations.split(",")) byDefinition.set(pictureKey(phrase), picture);
}

// Match complete glosses only. Conflicts, notes and isolated characters do not
// license a fallback. A negation cannot silently turn into a positive match.
function fromDefinition(meaning: string): Picture | undefined {
  const zh = definition(meaning)
    .replace(/\([^()]*\)/gu, " ")
    .replace(/^\s*\[(?:名词|动词|形容词|副词|外来语|名|动|形|副|名詞|動詞|形容詞)\]\s*/u, "")
    .replace(/^\s*(?:名词|动词|形容词|副词|外来语|名|动|形|副)\s*[:.]\s*/u, "");
  let match: Picture | undefined;
  for (const token of zh.split(/[、,;。.\n/|]/u)) {
    const phrase = pictureKey(token);
    if (phrase.length < 2) continue;
    const candidate = byDefinition.get(phrase);
    if (!candidate) continue;
    if (match && match !== candidate) return;
    match = candidate;
  }
  return match;
}

function headword(card: Lexeme): Lexeme {
  const spelling = card.word.normalize("NFKC").trim();
  const annotated = /^([^()[\]【】]+?)[(【[]([^()[\]【】]+)[)】\]]$/u.exec(spelling);
  if (!annotated?.[1] || !annotated[2]) return card;
  const word = annotated[1].trim();
  const note = normalizeWord(annotated[2]);
  if (
    /^(?:名词?|动词?|形容词|副词?|外来语|名詞|動詞|形容詞|自動詞|他動詞|他动词|自动词)$/u.test(note)
  )
    return { ...card, word };
  // A trailing kana annotation is a reading, not a second definition.
  if (!/^[ぁ-ゖァ-ヺー]+$/u.test(note)) return card;
  const kana = (s: string) =>
    normalizeWord(s).replace(/[ァ-ヶ]/gu, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
  if (card.reading && kana(note) !== kana(card.reading)) return card;
  if (!card.reading && !/[一-龯々]/u.test(word) && kana(note) !== kana(word)) return card;
  return { ...card, word, reading: card.reading || note };
}

// A card's written word, reading and short meaning are the only lookup inputs.
// Generated matches are presentation-only, never v1 indices or new card text.
export function meaningPicture(input: Lexeme): Picture | undefined {
  const card = headword(input);
  const original = pictureKey(card.word);
  if (!original || original.includes(":")) return;
  let key = pictureKey(pictureSense(card));
  if (!key) return;
  if (key === original && !byWord.has(key)) {
    const base = basePictureWord(key);
    if (base) {
      key = pictureKey(pictureSense({ ...card, word: base }));
      if (!key) return;
    }
  }
  const exact = byWord.get(key);
  if (key.includes(":")) return exact;
  const senses = otherSenses.get(key);
  if (exact && !senses) return exact;
  const translated = fromDefinition(card.meaning);
  if (translated && senses?.has(translated)) return translated;
  if (exact) return exact;
  return senses ? undefined : translated;
}

export function pictureFor(
  card: Pick<Card, "word" | "reading" | "meaning" | "example_zh"> & Partial<Pick<Card, "id">>,
  device?: ReadonlyMap<string, Picture>,
): Picture | undefined {
  const note = splitPicture(card.example_zh).picture;
  if (note && note[1] >= 2048) return note;
  return (
    cardArt(card) ??
    note ??
    device?.get(card.word) ??
    meaningPicture(card)
  );
}
