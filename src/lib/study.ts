import { splitExampleReading, splitPicture, type Card, type ReviewEvent } from "./cards";
import { groupTodayReviews, nextTokyoDayStart, tokyoDayStart } from "./history";
import { courseDay, lessonDate } from "./insights";
import { dailyDraw, MASTERED_STAGE, isSameDay, reviewDueTime } from "./srs";

export const DAILY_TARGET = 50;
export const DAILY_NEW_LIMIT = 25;
export const DAILY_MISS_LIMIT = 5;
export const COURSE_TARGET = 5;
export const DRAW_TARGET = 5;
export const DAILY_REVIEW_TARGET = DAILY_TARGET - DAILY_NEW_LIMIT - DAILY_MISS_LIMIT - DRAW_TARGET;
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
  const compact = (text: string) => text.normalize("NFKC").replace(/\s+/gu, "");
  const duplicate = card.reading && origin?.context &&
    compact(origin.context) === compact(card.word + "(" + card.reading + ")");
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
        ? lessonDate(origin.note ?? "") ?? origin.note
            ?.replace(/^Preply\s*/i, "")
            .replace(/\s*原文$/, "")
            .trim()
        : undefined,
    note: origin?.note,
    context: duplicate ? undefined : origin?.context,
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

export function dailyPlan(cards: readonly Card[], now: Date, newReviewed: ReadonlySet<string>, events: readonly ReviewEvent[] = []) {
  const { reviewed } = groupTodayReviews(cards, now);
  const reviewedIds = new Set(reviewed.map(({ id }) => id));
  const cutoff = nextTokyoDayStart(now).getTime();
  const due = sortForStudy(
    cards.filter((card) => !reviewedIds.has(card.id) && reviewDueTime(card) < cutoff),
    now,
  );
  // Count by the result before today's first answer, including after a manual retry.
  const start = tokyoDayStart(now).getTime();
  const previous = new Map<string, ReviewEvent>();
  const priorAnswers = new Map<string,Map<number,string>>();
  const attemptsToday = new Map<string, number>();
  for (const event of events) {
    if (!reviewedIds.has(event.card_id)) continue;
    const time = Date.parse(event.reviewed_at);
    if (!Number.isFinite(time) || time >= cutoff) continue;
    if (time >= start) {
      attemptsToday.set(event.card_id, (attemptsToday.get(event.card_id) ?? 0) + 1);
      continue;
    }
    const answers = priorAnswers.get(event.card_id) ?? new Map<number,string>();
    answers.set(time,event.result);
    priorAnswers.set(event.card_id,answers);
    const old = previous.get(event.card_id);
    if (!old || Date.parse(old.reviewed_at) < Date.parse(event.reviewed_at))
      previous.set(event.card_id, event);
  }
  let learned = 0;
  let retried = 0;
  let learnedCourse = 0;
  let sampled = 0;
  for (const card of reviewed) {
    const prior = previous.get(card.id);
    const learnedBefore = learned;
    if (prior?.result === "again") retried++;
    else if (!prior) {
      const attempts = card.correct_count + card.wrong_count;
      if (newReviewed.has(card.id) || attempts === 1 || attempts === attemptsToday.get(card.id)) learned++;
      else if (isRememberedAfterMistake(card) || (card.last_result === "again" && card.wrong_count > 1)) retried++;
    }
    if (learned > learnedBefore && courseDay(card)) learnedCourse++;
    const answers = priorAnswers.get(card.id);
    if (answers && answers.size >= MASTERED_STAGE && [...answers.keys()].sort((a,b)=>b-a)
      .slice(0,MASTERED_STAGE).every(t=>answers.get(t)==="good")) sampled++;
  }

  const remaining = Math.max(0, DAILY_TARGET - reviewed.length);
  const fresh = due.filter(isNewCard);
  const old = due.filter(c => !isNewCard(c) && c.last_result !== "again");
  const missed = due.filter(c => c.last_result === "again");
  const reserved = Math.min(fresh.length, remaining, Math.max(0, DAILY_NEW_LIMIT - learned));
  const mistakes = missed.sort((a,b) =>
    +tokyoDayStart(new Date(reviewDueTime(a))) - +tokyoDayStart(new Date(reviewDueTime(b))) ||
    b.wrong_count - a.wrong_count)
    .slice(0, Math.min(remaining - reserved, Math.max(0, DAILY_MISS_LIMIT - retried)));
  const oldSlots = Math.min(old.length, remaining - reserved - mistakes.length);
  const mastered = old.filter(c => c.stage >= MASTERED_STAGE)
    .sort((a,b) => dailyDraw(a.id, start) - dailyDraw(b.id, start) || a.id.localeCompare(b.id));
  const draw = mastered.slice(0, Math.min(oldSlots, Math.max(0, DRAW_TARGET - sampled)));
  const regular = [...old.filter(c => c.stage < MASTERED_STAGE), ...mastered.slice(draw.length)]
    .slice(0, oldSlots - draw.length).concat(draw);
  const slots = remaining - regular.length - mistakes.length;
  const lessons = fresh.flatMap(card => {
    const date = courseDay(card);
    return date ? [{card, date}] : [];
  }).sort((a,b) => b.date.localeCompare(a.date));
  const course = lessons.slice(0, Math.min(slots, Math.max(0, COURSE_TARGET - learnedCourse))).map(x => x.card);
  const classroom = new Set(lessons.map(x => x.card));
  const newCards = [...course, ...fresh.filter(c => !classroom.has(c)), ...lessons.slice(course.length).map(x => x.card)].slice(0, slots);

  // Spread the missed cards through the round instead of front-loading them.
  const reviews: Card[] = [];
  const count = regular.length + mistakes.length;
  for (let i = 0; i < count; i++) {
    const index = Math.ceil(i * mistakes.length / count);
    if (index < Math.ceil((i + 1) * mistakes.length / count)) reviews.push(mistakes[index]!);
    else reviews.push(regular[i - index]!);
  }
  const round: Card[] = [];
  for (let i = 0; i < Math.max(reviews.length, newCards.length); i++) {
    if (reviews[i]) round.push(reviews[i]!);
    if (newCards[i]) round.push(newCards[i]!);
  }
  return { course, draw, due, reviews, regular, mistakes, newCards, round, completed: reviewed.length };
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
