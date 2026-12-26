import forms from "./data/picture-forms.tsv?raw";
import { normalizeWord } from "./lexeme";

export const pictureKey = (value: string) => normalizeWord(value).toLowerCase();

// Entry spellings and verb classes from JMdict, see data/languageCredits.txt.
// A form which has two different bases is never resolved by insertion order.
type Index = Map<string, string | null>;
const aliases: Index = new Map();
const polite: Index = new Map();
const teForm: Index = new Map();
const pastAdjectives: Index = new Map();
function register(index: Index, word: string, key: string) {
  const previous = index.get(word);
  index.set(word, previous === undefined || previous === key ? key : null);
}

// Dictionary ending, polite stem ending, and て / で ending.
const endings: Record<string, [string, string, string]> = {
  vs: ["する", "し", "して"],
  vk: ["来る", "来", "来て"],
  go: ["く", "き", "って"],
  v1: ["る", "", "て"],
  v5u: ["う", "い", "って"],
  v5t: ["つ", "ち", "って"],
  v5r: ["る", "り", "って"],
  v5m: ["む", "み", "んで"],
  v5n: ["ぬ", "に", "んで"],
  v5b: ["ぶ", "び", "んで"],
  v5k: ["く", "き", "いて"],
  v5g: ["ぐ", "ぎ", "いで"],
  v5s: ["す", "し", "して"],
};

for (const row of forms.trim().split("\n")) {
  const [raw, type, variants] = row.split("\t");
  if (!raw || !type || !variants) continue;
  const key = pictureKey(raw);
  const spellings = variants === "-" ? [] : variants.split(",").map(pictureKey);
  for (const other of spellings) register(aliases, other, key);
  if (type === "-") continue;
  for (const spelling of [key, ...spellings]) {
    if (type === "adj-i") {
      if (spelling.endsWith("い")) register(pastAdjectives, spelling.slice(0, -1), key);
      continue;
    }
    const rule: string[] | undefined =
      type === "vk" && spelling.endsWith("くる") ? ["くる", "き", "きて"] : endings[type];
    if (!rule?.[0] || !spelling.endsWith(rule[0])) continue;
    const stem = spelling.slice(0, -rule[0].length);
    register(polite, stem + rule[1], key);
    register(teForm, stem + rule[2], key);
  }
}

// Only reduce an entire known form. Never strip negatives or try to extract
// words from an arbitrary sentence, a source note, or an example.
export function basePictureWord(key: string): string | undefined {
  if (aliases.has(key)) return aliases.get(key) ?? undefined;
  const politeForm = /^(.+?)(?:ます|ました|ましょう)$/u.exec(key);
  if (politeForm?.[1] && polite.has(politeForm[1])) return polite.get(politeForm[1]) ?? undefined;
  const past = /^(.+)かった(?:です)?$/u.exec(key);
  if (past?.[1]) return pastAdjectives.get(past[1]) ?? undefined;
  const progressive = /^(.+?[てで])(?:い(?:る|た|ます|ました)|る|た|ます|ました|ください)?$/u.exec(
    key,
  );
  if (progressive?.[1] && teForm.has(progressive[1]))
    return teForm.get(progressive[1]) ?? undefined;
  if (key.endsWith("でした")) return key.slice(0, -3);
  if (key.endsWith("た") || key.endsWith("だ")) {
    const te = key.slice(0, -1) + (key.endsWith("た") ? "て" : "で");
    return teForm.get(te) ?? undefined;
  }
  if (key.endsWith("です")) return key.slice(0, -2);
  return undefined;
}
