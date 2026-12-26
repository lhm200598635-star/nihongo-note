import extraUrl from "./data/loanwords-extra.tsv?url";
import basicData from "./data/loanwords.tsv?raw";
import { definition, normalizeWord, wordSense, type Lexeme } from "./lexeme";

// English equivalents, not etymologies. See the data licence in languageCredits.txt.
export interface English {
  text: string;
  ipa: string;
}

export interface EnglishDictionary {
  entries: ReadonlyMap<string, English>;
  byGloss: ReadonlyMap<string, English>;
}

function parse(data: string): EnglishDictionary {
  const byGloss = new Map<string, English>();
  const entries = new Map<string, English>();
  for (const row of data.split("\n")) {
    const [name, text, ipa] = row.split("\t");
    if (!name || !text || !ipa) continue;
    // A ? row is unsafe without the corresponding explicit gloss on the card.
    const key = name.startsWith("?") ? name + ":" + text.toLowerCase() : name;
    const entry = { text, ipa };
    entries.set(key, entry);
    if (!byGloss.has(englishKey(text))) byGloss.set(englishKey(text), entry);
  }
  return { entries, byGloss };
}

const core = parse(basicData);
const bySense: ReadonlyMap<string, English> = new Map([
  ["バス:車", { text: "bus", ipa: "bʌs" }],
  ["バス:低音", { text: "bass", ipa: "beɪs" }],
  ["バス:魚", { text: "bass", ipa: "bæs" }],
  ["バス:風呂", { text: "bath", ipa: "bæθ" }],
  ["ベース:音楽", { text: "bass guitar", ipa: "beɪs ɡɪˈtɑr" }],
  ["ベース:土台", { text: "base", ipa: "beɪs" }],
  ["コート:服", { text: "coat", ipa: "koʊt" }],
  ["コート:球場", { text: "court", ipa: "kɔrt" }],
  ["ライト:軽い", { text: "light", ipa: "laɪt" }],
  ["ライト:光", { text: "light", ipa: "laɪt" }],
  ["ライト:右", { text: "right", ipa: "raɪt" }],
  ["ファン:扇風機", { text: "fan", ipa: "fæn" }],
  ["ファン:人", { text: "fan", ipa: "fæn" }],
  ["バイト:単位", { text: "byte", ipa: "baɪt" }],
  ["バンド:帯", { text: "band", ipa: "bænd" }],
  ["トラック:走路", { text: "track", ipa: "træk" }],
  ["ネット:網", { text: "net", ipa: "nɛt" }],
  ["ノート:音符", { text: "note", ipa: "noʊt" }],
  ["シート:座席", { text: "seat", ipa: "sit" }],
  ["シート:薄片", { text: "sheet", ipa: "ʃit" }],
  ["シート:表", { text: "spreadsheet", ipa: "ˈsprɛdˌʃit" }],
  ["ミキサー:音響", { text: "audio mixer", ipa: "ˈɔdioʊ ˌmɪksɚ" }],
  ["フロント:受付", { text: "front desk", ipa: "ˈfrʌnt ˌdɛsk" }],
  ["コンパス:方位", { text: "compass", ipa: "ˈkʌmpəs" }],
  ["コンパス:製図", { text: "drawing compass", ipa: "ˈdrɔɪŋ ˌkʌmpəs" }],
  ["スコア:楽譜", { text: "score", ipa: "skɔr" }],
  ["コード:和音", { text: "chord", ipa: "kɔrd" }],
  ["コード:電線", { text: "cord", ipa: "kɔrd" }],
  ["コード:符号", { text: "code", ipa: "koʊd" }],
  ["キーボード:楽器", { text: "keyboard", ipa: "ˈkiˌbɔrd" }],
  ["キーボード:入力", { text: "keyboard", ipa: "ˈkiˌbɔrd" }],
  ["ホーム:駅", { text: "platform", ipa: "ˈplætˌfɔrm" }],
  ["プラットフォーム:駅", { text: "platform", ipa: "ˈplætˌfɔrm" }],
  ["ホーム:家", { text: "home", ipa: "hoʊm" }],
  ["マウス:機器", { text: "mouse", ipa: "maʊs" }],
  ["ボール:球", { text: "ball", ipa: "bɔl" }],
  ["バレー:谷", { text: "valley", ipa: "ˈvæli" }],
  ["ダイヤ:時刻", { text: "timetable", ipa: "ˈtaɪmˌteɪbəl" }],
  ["アップル:果実", { text: "apple", ipa: "ˈæpəl" }],
  ["ソース:情報", { text: "source", ipa: "sɔrs" }],
  ["ソフト:柔らかい", { text: "soft", ipa: "sɔft" }],
  ["サイン:合図", { text: "sign", ipa: "saɪn" }],
  ["サイン:記念", { text: "autograph", ipa: "ˈɔtəˌɡræf" }],
  ["キー:鍵", { text: "key", ipa: "ki" }],
  ["バー:bar", { text: "bar", ipa: "bɑr" }],
  ["ポイント:得点", { text: "points", ipa: "pɔɪnts" }],
  ["ポイント:要点", { text: "key point", ipa: "ˈki ˌpɔɪnt" }],
  ["ポイント:点", { text: "point", ipa: "pɔɪnt" }],
  ["パス:経路", { text: "path", ipa: "pæθ" }],
  ["パス:通過", { text: "pass", ipa: "pæs" }],
  ["ドライバー:運転", { text: "driver", ipa: "ˈdraɪvɚ" }],
  ["ドライバー:工具", { text: "screwdriver", ipa: "ˈskruˌdraɪvɚ" }],
  ["サービス:接客", { text: "service", ipa: "ˈsɝvɪs" }],
  ["フリー:無料", { text: "free", ipa: "fri" }],
  ["パート:仕事", { text: "part-time job", ipa: "ˌpɑrt ˈtaɪm dʒɑb" }],
  ["アイス:氷", { text: "ice", ipa: "aɪs" }],
  ["キャップ:首長", { text: "leader", ipa: "ˈlidɚ" }],
]);

let pending: Promise<EnglishDictionary | undefined> | undefined;

// A single versioned static resource, independent of any word or user. Failed
// requests are retried on a future visit. Practice works without the extension.
async function readExtendedText() {
  const response = await fetch(extraUrl, { credentials: "omit" });
  if (!response.ok) throw new Error("Dictionary unavailable");
  return response.text();
}

export function loadExtendedDictionary() {
  if (!pending) {
    pending = readExtendedText()
      .then((text) => {
        if (!text.includes("\t") || text.startsWith("<")) throw new Error("Invalid dictionary");
        return parse(text);
      })
      .catch(() => {
        pending = undefined;
        return undefined;
      });
  }
  return pending;
}

export function isLoanCandidate(word: string) {
  const key = normalizeWord(word);
  return /[ァ-ヺ][ァ-ヺー]/u.test(key) && key !== "ガンダム";
}

export function needsEnglishData(card: Lexeme) {
  if (!isLoanCandidate(card.word)) return false;
  const key = wordSense(card);
  return !!key && !bySense.has(key) && !core.entries.has(key) && !key.includes(":");
}

function englishKey(text: string) {
  return text
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[‐‑–-]/g, " ")
    .replace(/\s+/gu, " ");
}

function explicitGloss(zh: string) {
  const candidate = /\(([a-z][a-z' -]{1,48})\)\s*[。.]?$/i.exec(zh)?.[1];
  return candidate?.trim().toLowerCase();
}

export function englishFor(card: Lexeme, extra?: EnglishDictionary): English | undefined {
  if (!isLoanCandidate(card.word)) return;
  const key = wordSense(card);
  if (!key) return;
  const exact = bySense.get(key);
  if (exact) return exact;
  const zh = definition(card.meaning);
  const supplied = explicitGloss(zh);
  const automatic = core.entries.get(key) ?? extra?.entries.get(key);
  if (!supplied) return automatic;
  const lookup = "?" + key + ":" + supplied;
  const matched = core.entries.get(lookup) ?? extra?.entries.get(lookup);
  if (matched) return matched;
  // A bracketed English gloss can also identify an unseen katakana spelling.
  // Use only a complete, known dictionary phrase, never the learner's raw text.
  if (
    !automatic &&
    /^[ァ-ヺー]+$/u.test(key) &&
    !/^(?:ガンダム|ポケモン|アニメキャラ)$/u.test(key)
  ) {
    const normalized = englishKey(supplied);
    return core.byGloss.get(normalized) ?? extra?.byGloss.get(normalized);
  }
  // Do not contradict a disambiguating English label, or pronounce a free-form note.
  if (automatic && englishKey(supplied) === englishKey(automatic.text)) return automatic;
  return undefined;
}

function withoutEnglish(meaning: string) {
  return (
    meaning.replace(/\s*[（(][a-zA-Z][a-zA-Z' -]{1,48}[)）]\s*([。.])?$/u, "$1").trim() || meaning
  );
}

// A question should not depend on loading the extra dictionary. Only suppress
// a trailing English hint when the learner still has a Chinese prompt.
export function questionMeaning(word: string, meaning: string) {
  return isLoanCandidate(word) && /\p{Script=Han}/u.test(meaning)
    ? withoutEnglish(meaning)
    : meaning;
}

// Remove repeated parenthesized English on the answer surface only.
export function displayMeaning(meaning: string, english?: English) {
  if (!english) return meaning;
  const supplied = explicitGloss(definition(meaning));
  if (!supplied || englishKey(supplied) !== englishKey(english.text)) return meaning;
  return withoutEnglish(meaning);
}
