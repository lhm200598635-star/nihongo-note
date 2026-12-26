import pairs from "./data/contrasts.tsv?raw";
import { normalizeWord, wordSense, type Lexeme } from "./lexeme";

interface Term {
  word: string;
  reading: string;
  meaning: string;
}
export type Contrast = Term & { kind: "近义" | "反义" | "辨析"; note: string };

const index = new Map<string, Contrast[]>();

// Both directions use the same distinction. A sense suffix is lookup-only.
// A display override (ついたち=一日) keeps the original spelling on screen.
function term(names: string, reading: string, meaning: string) {
  const [ids = "", display] = names.split("=");
  const keys = ids.split(",").map(normalizeWord);
  const word = display ?? keys[0]?.split(":")[0] ?? "";
  return { keys, value: { word, reading, meaning } };
}

function link(keys: string[], contrast: Contrast) {
  for (const key of keys) {
    const related = index.get(key) ?? [];
    related.push(contrast);
    index.set(key, related);
  }
}

for (const row of pairs.trim().split("\n")) {
  const [kind, a, ar, az, b, br, bz, note] = row.split("\t");
  if (kind !== "近义" && kind !== "反义" && kind !== "辨析") continue;
  if (!a || !ar || !az || !b || !br || !bz || !note) continue;
  const left = term(a, ar, az);
  const right = term(b, br, bz);
  link(left.keys, { kind, ...right.value, note });
  link(right.keys, { kind, ...left.value, note });
}

export function comparisonsFor(card: Lexeme): readonly Contrast[] {
  const key = wordSense(card);
  const found = index.get(key) ?? [];
  // Show at most one of each type before adding a second of the same type.
  if (found.length <= 2) return found;
  const first: Contrast[] = [];
  for (const kind of ["近义", "反义", "辨析"]) {
    const item = found.find((x) => x.kind === kind);
    if (item) first.push(item);
  }
  return first.length < 2 ? found.slice(0, 2) : first.slice(0, 2);
}
