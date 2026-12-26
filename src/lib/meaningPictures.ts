import rows from "./data/picture-meanings.tsv?raw";
import type { Picture } from "./cards";
import { definition, normalizeWord, wordSense, type Lexeme } from "./lexeme";

const byWord = new Map<string, Picture>();
const byDefinition = new Map<string, Picture>();

for (const row of rows.trim().split("\n")) {
  const [id, names, translations, caption = ""] = row.split("\t");
  if (!id || !names || !translations) continue;
  const picture: Picture = [caption, Number(id)];
  for (const word of names.split(",")) byWord.set(normalizeWord(word), picture);
  for (const phrase of translations.split(",")) byDefinition.set(phrase.normalize("NFKC"), picture);
}

// These pictures are presentation-only. Never append them to the translation,
// import them as v1 indices or put the text of a card in a URL.
export function meaningPicture(card: Lexeme): Picture | undefined {
  const key = wordSense(card);
  if (!key) return undefined;
  const exact = byWord.get(key);
  if (exact) return exact;
  if (key.includes(":")) return undefined;
  // Match whole definitions, not substrings. Two conflicting pictures are
  // ambiguous. A single Han character is too weak to infer a sense by itself.
  const zh = definition(card.meaning)
    .replace(/\([^()]*\)/gu, " ")
    .replace(/^(?:名词|动词|形容词|副词|外来语|名|动|形|副)\s*[:.]\s*/u, "");
  let match: Picture | undefined;
  for (const token of zh.split(/[、,;。.\n/｜|]/u)) {
    const phrase = token.trim();
    if (phrase.length < 2) continue;
    const candidate = byDefinition.get(phrase);
    if (!candidate) continue;
    if (match && match !== candidate) return;
    match = candidate;
  }
  return match;
}
