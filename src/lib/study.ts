import { splitExampleReading, splitPicture, type Card } from "./cards";
import { groupTodayReviews, nextTokyoDayStart } from "./history";
import { isSameDay, reviewDueTime } from "./srs";

export const DAILY_TARGET = 50;
export const DAILY_NEW_LIMIT = 8;
export const PRACTICE_LIMIT = 20;

export const practiceModes = [
  { id: "japanese", label: "看日语" },
  { id: "chinese", label: "看中文说日语" },
  { id: "listening", label: "听音猜意思" },
] as const;

export type PracticeMode = (typeof practiceModes)[number]["id"];

export const practiceSources = ["Chika 老师课堂", "每周学习对话", "其他词卡"] as const;

const topicPatterns = [
  [
    "交通出行",
    /最寄り|改札|乗り換え|駐輪|地下鉄|定期券|バス停|終電|車站|地铁|换乘|停车|末班车|车票/,
  ],
  [
    "购物餐饮",
    /買い物|会計|マイバッグ|レジ袋|レシート|お釣り|注文|定食|おかわり|テイクアウト|购物|结账|点餐|菜单|超市|餐厅|打包|找零|收据/,
  ],
  [
    "打工面试",
    /アルバイト|求人|採用|面接|応募|選考|勤務|履歴書|給与|シフト|兼职|打工|招聘|录用|面试|简历|排班|工资/,
  ],
  [
    "学校学习",
    /授業|自習|宿題|教科書|試験|放課後|文法|教室|课堂|自习|作业|课本|考试|放学|语法|教室/,
  ],
  ["日剧和口语", /ドラマ|台詞|セリフ|定番|関西弁|口癖|日剧|台词|方言|口语|对白|口头禅/],
  [
    "音乐和演出",
    /ギター|ベース|伴奏|旋律|楽器|ステージ|リハーサル|和音|吹奏楽|吉他|贝斯|伴奏|旋律|乐器|音乐|彩排|舞台/,
  ],
] as const;

export const practiceTopics = topicPatterns.map(([topic]) => topic);

function splitSource(text: string) {
  const marker = /【(Preply[^】]*|每周[^】]*学习语境)】/i.exec(text);
  const name = marker?.[1];
  if (!marker || !name) return { text };

  return {
    text: text.slice(0, marker.index).trimEnd(),
    source: name.startsWith("每周") ? practiceSources[1] : practiceSources[0],
    note: name,
    context: text.slice(marker.index + marker[0].length).trim(),
  };
}

export function studyContent(
  card: Pick<Card, "word" | "meaning" | "example" | "example_zh"> & Partial<Pick<Card, "reading">>,
) {
  const meaning = splitSource(card.meaning);
  const { text: exampleText, reading: exampleReading } = splitExampleReading(card.example);
  const example = splitSource(exampleText);
  const { text: translation, picture } = splitPicture(card.example_zh);
  const exampleZh = splitSource(translation);
  const origin = [meaning, example, exampleZh].find((part) => part.source);
  const topicText = [card.word, meaning.text, example.text, exampleZh.text, origin?.context].join(
    " ",
  );

  return {
    meaning: meaning.text,
    picture,
    example: example.text,
    exampleReading,
    exampleZh: exampleZh.text,
    source: origin?.source ?? practiceSources[2],
    lesson:
      origin?.source === practiceSources[0]
        ? origin.note
            ?.replace(/^Preply\s*/i, "")
            .replace(/\s*原文$/, "")
            .trim()
        : undefined,
    note: origin?.note,
    context:
      card.reading &&
      origin?.context?.normalize("NFKC") ===
        (card.word + "(" + card.reading + ")").normalize("NFKC")
        ? undefined
        : origin?.context,
    topics: topicPatterns.filter(([, pattern]) => pattern.test(topicText)).map(([name]) => name),
  };
}

export function isNewCard(card: Card) {
  return (
    !card.last_reviewed_at &&
    !card.last_result &&
    card.stage === 0 &&
    card.correct_count === 0 &&
    card.wrong_count === 0
  );
}

export function isRememberedAfterMistake(card: Card) {
  return card.stage === 1 && card.last_result === "good" && card.wrong_count > 0;
}

function reviewPriority(card: Card) {
  if (card.last_result === "again") return 0;
  if (isRememberedAfterMistake(card)) return 1;
  if (isNewCard(card)) return 3;
  return 2;
}

export function sortForStudy(cards: readonly Card[], now: Date) {
  return [...cards].sort(
    (left, right) =>
      Number(isSameDay(left.last_reviewed_at, now)) -
        Number(isSameDay(right.last_reviewed_at, now)) ||
      reviewPriority(left) - reviewPriority(right) ||
      reviewDueTime(left) - reviewDueTime(right),
  );
}

export function dailyPlan(cards: readonly Card[], now: Date, newReviewed: ReadonlySet<string>) {
  const { reviewed } = groupTodayReviews(cards, now);
  const reviewedIds = new Set(reviewed.map(({ id }) => id));
  const cutoff = nextTokyoDayStart(now).getTime();
  const due = sortForStudy(
    cards.filter((card) => !reviewedIds.has(card.id) && reviewDueTime(card) < cutoff),
    now,
  );
  // A first answer on another device may not be in this browser's daily set.
  const learned = reviewed.filter(
    (card) => newReviewed.has(card.id) || card.correct_count + card.wrong_count === 1,
  ).length;
  const remaining = Math.max(0, DAILY_TARGET - reviewed.length);
  const fresh = due.filter(isNewCard);
  const reserved = Math.min(fresh.length, Math.max(0, DAILY_NEW_LIMIT - learned), remaining);
  const reviews = due.filter((card) => !isNewCard(card)).slice(0, remaining - reserved);
  const newCards = fresh.slice(0, remaining - reviews.length);

  // Show unfamiliar words early even when the learner stops partway through.
  const round: Card[] = [];
  for (let i = 0; i < Math.max(reviews.length, newCards.length); i++) {
    const old = reviews[i];
    const fresh = newCards[i];
    if (old) round.push(old);
    if (fresh) round.push(fresh);
  }
  return { due, reviews, newCards, round, completed: reviewed.length };
}

export function readDailyNewCards(scope: string, day: string): Set<string> {
  try {
    const entry = JSON.parse(window.localStorage.getItem(`jpnote.new-today.${scope}`) ?? "null");
    if (entry?.day === day && Array.isArray(entry.ids)) {
      return new Set<string>(entry.ids.filter((id: unknown) => typeof id === "string"));
    }
  } catch {
    // The plan can still run in memory when browser storage is unavailable.
  }
  return new Set();
}

export function saveDailyNewCards(scope: string, day: string, ids: ReadonlySet<string>) {
  try {
    window.localStorage.setItem(
      `jpnote.new-today.${scope}`,
      JSON.stringify({ day, ids: [...ids] }),
    );
  } catch {
    // Continue the current session when browser storage is unavailable.
  }
}
