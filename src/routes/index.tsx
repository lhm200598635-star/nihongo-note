import { toast } from "sonner";
import { CheckIn } from "@/components/CheckIn";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { PracticeCard } from "@/components/PracticeCard";
import { useDevicePictures } from "@/lib/devicePictures";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useCardActions, useCards, useReviewHistory } from "@/lib/useCards";
import { INTERVALS, MISS_DAYS, nextIntervalDays } from "@/lib/srs";
import {
  groupTodayReviews,
  historicalReviewGroups,
  tokyoDayStart,
  type ReviewGroups,
} from "@/lib/history";
import { useReviewDay } from "@/lib/useReviewDay";
import { SEED_CARDS } from "@/lib/seed";
import {
  COURSE_TARGET, DRAW_TARGET,
  DAILY_TARGET,
  DAILY_NEW_LIMIT,
  DAILY_MISS_LIMIT,
  DAILY_REVIEW_TARGET,
  dailyPlan,
  isNewCard,
  practiceModes,
  practiceSources,
  practiceTopics,
  PRACTICE_LIMIT,
  readDailyNewCards,
  saveDailyNewCards,
  sortForStudy,
  studyContent,
  type PracticeMode,
} from "@/lib/study";
import type { Card } from "@/lib/cards";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "今日复习 · 我的日语词库" },
      {
        name: "description",
        content: `连续记住后依次间隔 ${INTERVALS.join(" / ")} 天，翻卡查看读音、意思和例句。`,
      },
      { property: "og:title", content: "今日复习 · 我的日语词库" },
      { property: "og:description", content: "按间隔复习日语单词的闪卡。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReviewPage,
});

function ReviewPage() {
  const data = useCards();
  return <ReviewSession key={data.scope} data={data} />;
}

const resultFilters = [
  { id: "reviewed", label: "已复习" },
  { id: "again", label: "没记住" },
  { id: "good", label: "记住" },
] as const;

function ReviewResults({ groups, onRetry }: { groups: ReviewGroups; onRetry: () => void }) {
  const [filter, setFilter] = useState<(typeof resultFilters)[number]["id"]>("again");
  const list = groups[filter];
  return (
    <section aria-label="今日复习结果" className="paper mt-4 rounded-3xl p-4 sm:p-6">
      <h2 className="text-lg font-semibold">今日复习结果</h2>
      <div role="group" aria-label="按结果筛选" className="mt-3 grid grid-cols-3 gap-2">
        {resultFilters.map(({ id, label }) => (
          <Button
            key={id}
            variant={filter === id ? "default" : "soft"}
            size="touch"
            className="h-auto min-h-11 flex-col gap-0 px-1 py-2"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            <span>{label}</span>
            <span className="text-lg tabular-nums">{groups[id].length}</span>
          </Button>
        ))}
      </div>
      {groups.again.length > 0 && (
        <Button size="touch" className="mt-4 w-full" onClick={onRetry}>
          <RotateCcw aria-hidden="true" />
          重练没记住的词
        </Button>
      )}
      {list.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          {groups.reviewed.length === 0
            ? "今天还没有复习记录。"
            : filter === "again"
              ? "今天没有待重练的词。"
              : "这组暂时没有词。"}
        </p>
      ) : (
        <ul className="mt-4 max-h-64 divide-y overflow-y-auto pr-3 [scrollbar-gutter:stable]">
          {list.map((card) => (
            <li key={card.id} className="flex items-baseline justify-between gap-3 py-2.5">
              <div className="min-w-0 break-words">
                <span lang="ja" className="font-jp font-bold">
                  {card.word}
                </span>
                {card.reading && card.reading !== card.word && (
                  <span lang="ja" className="ml-2 text-sm text-muted-foreground">
                    {card.reading}
                  </span>
                )}
              </div>
              {filter === "reviewed" && card.last_result && (
                <span className="shrink-0 text-xs text-muted-foreground">
                  {card.last_result === "good" ? "记住" : "没记住"}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type ResultFilter = (typeof resultFilters)[number]["id"];

function HistoryResults({
  groups,
  filter,
  onFilter,
  loading,
  isError,
  onReload,
  onReview,
}: {
  groups: ReviewGroups;
  filter: ResultFilter;
  onFilter: (filter: ResultFilter) => void;
  loading: boolean;
  isError: boolean;
  onReload: () => void;
  onReview: (cards: readonly Card[]) => void;
}) {
  const list = groups[filter];
  const remembered = new Set(groups.good.map(({ id }) => id));
  return (
    <section aria-label="历史学习记录" className="paper mt-4 rounded-3xl p-4 sm:p-6">
      <h2 className="text-lg font-semibold">历史学习记录</h2>
      <p className="mt-2 text-sm text-muted-foreground">最近一次复习在今天之前的词，按最后一次作答分组。</p>
      <div role="group" aria-label="历史结果筛选" className="mt-3 grid grid-cols-3 gap-2">
        {resultFilters.map(({ id, label }) => (
          <Button
            key={id}
            variant={filter === id ? "default" : "soft"}
            size="touch"
            className="h-auto min-h-11 flex-col gap-0 px-1 py-2"
            aria-pressed={filter === id}
            onClick={() => onFilter(id)}
          >
            <span>{label}</span>
            <span className="text-lg tabular-nums">{groups[id].length}</span>
          </Button>
        ))}
      </div>
      {loading ? (
        <p className="mt-4 text-sm text-muted-foreground">历史记录加载中…</p>
      ) : isError ? (
        <div className="mt-4">
          <p className="text-sm text-muted-foreground">
            逐次记录加载失败，当前只显示词卡中可确认的历史。
          </p>
          <Button variant="soft" size="touch" className="mt-2 w-full" onClick={onReload}>
            重新加载历史记录
          </Button>
        </div>
      ) : groups.reviewed.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          暂无可确认的历史复习记录，从未学习的单词不计入。
        </p>
      ) : list.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">这一组暂时没有词卡。</p>
      ) : (
        <>
          <ul aria-label="历史词卡" className="mt-4 max-h-64 divide-y overflow-y-auto pr-3 [scrollbar-gutter:stable]">
            {list.map((card) => (
              <li key={card.id} className="flex items-baseline gap-2 py-2.5">
                <span lang="ja" className="min-w-0 break-words font-jp font-bold">
                  {card.word}
                </span>
                {card.reading && card.reading !== card.word && (
                  <span lang="ja" className="min-w-0 break-words text-sm text-muted-foreground">
                    {card.reading}
                  </span>
                )}
                {filter === "reviewed" && (
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                    {remembered.has(card.id) ? "记住" : "没记住"}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <Button size="touch" className="mt-3 w-full" onClick={() => onReview(list)}>
            重新测试这组（{list.length} 个）
          </Button>
        </>
      )}
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        旧词卡只保留最近一次结果，更早且未保存的作答无法还原；此后的每次复习会纳入历史。
      </p>
    </section>
  );
}

function ReviewSession({ data }: { data: ReturnType<typeof useCards> }) {
  const { cards, loading, mode, scope, isError, refetch } = data;
  const { pictures } = useDevicePictures(scope);
  const history = useReviewHistory();
  const { grade, bulkAdd, refreshReviews } = useCardActions();
  const [queue, setQueue] = useState<string[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [retryIds, setRetryIds] = useState<Set<string>>(() => new Set());
  const [autoRetry, setAutoRetry] = useState(true);
  const [pendingAnswer, setPendingAnswer] = useState<{
    queue: string[];
    result: "good" | "again";
  } | null>(null);
  const [historyFilter, setHistoryFilter] = useState<ResultFilter>("reviewed");
  const [promptMode, setPromptMode] = useState<PracticeMode>("japanese");
  const [source, setSource] = useState("");
  const [topic, setTopic] = useState("");
  const [lesson, setLesson] = useState("");
  const [newProgress, setNewProgress] = useState<{ day: string; ids: Set<string> }>();
  const saving = useRef(false);
  const now = useReviewDay();
  const day = tokyoDayStart(now).toISOString();
  useEffect(() => {
    const sync = () => setNewProgress({ day, ids: readDailyNewCards(scope, day) });
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [day, scope]);

  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const contentById = useMemo(
    () => new Map(cards.map((card) => [card.id, studyContent(card)])),
    [cards],
  );
  const classes = useMemo(() => {
    const map = new Map<string, Card[]>();
    for (const card of cards) {
      const label = contentById.get(card.id)?.lesson;
      if (!label) continue;
      const group = map.get(label) ?? [];
      group.push(card);
      map.set(label, group);
    }
    return map;
  }, [cards, contentById]);
  const lessons = [...classes.keys()].sort((a,b) => b.localeCompare(a,"zh-Hans",{numeric:true}));
  const [selected,selectClass] = useState("");
  const active = classes.has(selected) ? selected : lessons[0];
  const currentClass = classes.get(active ?? "") ?? [];
  const plan = useMemo(
    () => dailyPlan(cards, now, newProgress?.day === day ? newProgress.ids : new Set(), history.events),
    [cards, now, day, newProgress, history.events],
  );
  const groups = useMemo(() => groupTodayReviews(cards, now), [cards, now]);
  const historical = useMemo(
    () => historicalReviewGroups(cards, history.events, now),
    [cards, history.events, now],
  );
  const scopedPractice = useMemo(() => {
    if (!source && !topic) return [];
    const matching = cards.filter((card) => {
      const details = contentById.get(card.id);
      return (
        details &&
        (!source || details.source === source) &&
        (!topic || details.topics.some((label) => label === topic)) &&
        (!lesson || details.lesson === lesson)
      );
    });
    return sortForStudy(matching, now).slice(0, PRACTICE_LIMIT);
  }, [cards, contentById, now, source, topic, lesson]);
  const remaining = queue?.filter((id) => byId.has(id)) ?? [];
  const upcoming = pendingAnswer?.queue.filter((id) => byId.has(id));
  const shown = upcoming?.length && upcoming[0] !== remaining[0] ? upcoming : remaining;
  const showingNext = shown !== remaining;
  const start = (list: readonly Card[], allowRetry = true) => {
    setRetryIds(new Set());
    setAutoRetry(allowRetry);
    setQueue(list.map((card) => card.id));
    setFlipped(false);
    setDoneCount(0);
    setCorrectCount(0);
  };
  const retry = () => start(groups.again, false);
  const historyResults = (
    <HistoryResults
      groups={historical}
      filter={historyFilter}
      onFilter={setHistoryFilter}
      loading={history.loading}
      isError={history.isError}
      onReload={() => void history.refetch()}
      onReview={(list) => start(list, false)}
    />
  );

  if (loading) return <PageHeader title="今日复习" sub="加载中…" />;

  if (isError && !data.data)
    return (
      <div>
        <PageHeader title="今日复习" sub="词库加载失败" />
        <Button size="touch" onClick={() => void refetch()}>
          重新加载
        </Button>
      </div>
    );

  if (cards.length === 0) {
    return (
      <div>
        <PageHeader title="今日复习" />
        <div className="paper rounded-3xl p-6 text-center">
          <p className="text-lg font-semibold">词库还是空的</p>
          <p className="mt-2 text-sm text-muted-foreground">
            可以先导入 30 个示例词，或去「词库」添加自己的单词。
          </p>
          <Button
            size="touch"
            className="mt-5 w-full"
            disabled={bulkAdd.isPending}
            onClick={() => bulkAdd.mutate(SEED_CARDS)}
          >
            导入 30 个示例词
          </Button>
          {mode==="cloud" && <Button asChild size="touch" variant="soft" className="mt-3 w-full"><Link to="/words" hash="shared">从共享词库选词</Link></Button>}
        </div>
      </div>
    );
  }

  const current = byId.get(shown[0] ?? "");

  if (!queue || (remaining.length === 0 && doneCount === 0)) {
    const dailyCards = plan.round;
    const todayTotal = groups.reviewed.length + dailyCards.length;
    return (
      <div>
        <PageHeader
          title="今日复习"
          sub={mode === "cloud" ? "已登录 · 云端同步" : "本机模式 · 登录后可云端保存"}
          right={mode==="cloud" && <Button asChild variant="soft" size="touch"><Link to="/words" hash="shared">共享词库</Link></Button>}
        />
        <CheckIn cards={cards} events={history.events} now={now} loading={history.loading} error={history.isError} />
        <section aria-labelledby="daily-practice" className="paper rounded-3xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="daily-practice" className="text-lg font-semibold">
              今日小轮
            </h2>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium tabular-nums text-primary">
              已练 {groups.reviewed.length} / {todayTotal} 个
            </span>
          </div>
          <p className="mt-2 text-base font-medium">
            今日计划剩余 {plan.round.length} 个 · 词库待学总数 {plan.due.length} 个
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            新词 {plan.newCards.length} 个 · 到期旧词 {plan.regular.length} 个 · 错题 {plan.mistakes.length} 个
          </p>
          {(plan.course.length > 0 || plan.draw.length > 0) && <p className="mt-1 text-sm text-primary">{plan.course.length>0 && <>其中网课新词 {plan.course.length} 个 · </>}掌握词抽查 {plan.draw.length} 个</p>}
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            每天计划 {DAILY_TARGET} 个不同的词，优先安排 {classes.size ? <>{DAILY_NEW_LIMIT - COURSE_TARGET} 个新词、{COURSE_TARGET} 个近期网课新词</> : <>{DAILY_NEW_LIMIT} 个新词</>}、{DAILY_REVIEW_TARGET} 个到期旧词、{DRAW_TARGET} 个已到期的掌握词抽查和最多 {DAILY_MISS_LIMIT} 个错题。数量不足时用新词或其他到期旧词补齐。没记住的词在轮末重练一次，明天再复习。当天同一词只计一次，超额加练会同步增加已练数和进度分母。连续记住后依次间隔 {INTERVALS.join(" / ")} 天。
          </p>
          {todayTotal < DAILY_TARGET && (
            <p className="mt-1 text-sm text-muted-foreground">
              今日小轮可安排的词不足 {DAILY_TARGET} 个，未到期的词不会提前出现。
            </p>
          )}
          <div role="group" aria-label="选择练习方式" className="mt-4 grid grid-cols-3 gap-2">
            {practiceModes.map(({ id, label }) => (
              <Button
                key={id}
                size="touch"
                variant={promptMode === id ? "default" : "soft"}
                className="h-auto min-h-12 whitespace-normal px-1 py-2 text-sm"
                aria-pressed={promptMode === id}
                onClick={() => setPromptMode(id)}
              >
                {label}
              </Button>
            ))}
          </div>
          <Button
            size="xl"
            className="mt-4 w-full"
            disabled={dailyCards.length === 0 || (history.loading && plan.completed > 0)}
            onClick={() => start(dailyCards)}
          >
            {dailyCards.length ? "开始今日小轮" : "今日小轮已完成"}
          </Button>
          {plan.due.length > 0 && plan.due.length !== dailyCards.length && (
            <Button
              variant="ghost"
              size="touch"
              className="mt-2 w-full"
              onClick={() => start(plan.due)}
            >
              额外练习全部待练词（{plan.due.length}，不限错题数）
            </Button>
          )}
          {plan.due.length === 0 && (
            <Button asChild variant="ghost" size="touch" className="mt-2 w-full">
              <Link to="/words">浏览词库</Link>
            </Button>
          )}
        </section>
        {active && <section aria-label="网课复习" className="paper mt-4 rounded-3xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">网课复习</h2>
            <select aria-label="选择网课日期" value={active} onChange={e=>selectClass(e.target.value)}
              className="h-11 max-w-full rounded-xl border bg-background px-2">
              {lessons.map(name=><option key={name} value={name}>{name} · {classes.get(name)?.length} 词</option>)}
            </select>
          </div>
          <p className="my-2 text-sm text-muted-foreground">已学 {currentClass.filter(c=>c.last_reviewed_at).length} / {currentClass.length} 个 · 上次没记住 {currentClass.filter(c=>c.last_result==="again").length} 个</p>
          <Button size="touch" variant="soft" className="w-full" onClick={()=>start(sortForStudy(currentClass,now))}>整课加练（{currentClass.length} 个）</Button>
        </section>}
        <ReviewResults groups={groups} onRetry={retry} />
        {historyResults}
        <section aria-labelledby="topic-practice" className="paper mt-4 rounded-3xl p-4 sm:p-6">
          <h2 id="topic-practice" className="text-lg font-semibold">
            按来源或场景练习
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="min-w-0 text-sm text-muted-foreground">
              来源
              <select
                className="mt-1 h-12 w-full min-w-0 rounded-xl border bg-background px-2 text-base text-foreground"
                value={source}
                onChange={(event) => {
                  setSource(event.target.value);
                  setLesson("");
                }}
              >
                <option value="">全部来源</option>
                {practiceSources.filter(name=>name!==practiceSources[0] || classes.size>0).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-sm text-muted-foreground">
              场景
              <select
                className="mt-1 h-12 w-full min-w-0 rounded-xl border bg-background px-2 text-base text-foreground"
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
              >
                <option value="">全部场景</option>
                {practiceTopics.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          </div>
          {source === practiceSources[0] && lessons.length > 0 && (
            <label className="mt-3 block text-sm text-muted-foreground">
              上课日期
              <select
                className="mt-1 h-12 w-full min-w-0 rounded-xl border bg-background px-2 text-base text-foreground"
                value={lesson}
                onChange={(event) => setLesson(event.target.value)}
              >
                <option value="">全部课堂</option>
                {lessons.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          )}
          {(source || topic) &&
            (scopedPractice.length ? (
              <Button
                variant="soft"
                size="touch"
                className="mt-3 w-full"
                onClick={() => start(scopedPractice)}
              >
                练这一组（{scopedPractice.length} 张）
              </Button>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">这组暂时没有词卡。</p>
            ))}
        </section>
      </div>
    );
  }

  if (!current) {
    return (
      <div>
        <PageHeader title="今日复习" />
        <div className="paper rounded-3xl p-8 text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <p className="mt-3 text-xl font-bold">复习完成！</p>
          <p className="mt-1 text-muted-foreground">
            答对 {correctCount} 个词 · 作答 {doneCount} 次
          </p>
          <Button size="touch" className="mt-6 w-full" onClick={() => setQueue(null)}>
            返回
          </Button>
        </div>
        <CheckIn cards={cards} events={history.events} now={now} loading={history.loading} error={history.isError} />
        <ReviewResults groups={groups} onRetry={retry} />
        {historyResults}
      </div>
    );
  }

  const canRetry = autoRetry && !retryIds.has(current.id);
  const pendingProgress = showingNext ? 1 : 0;
  const details = contentById.get(current.id) ?? studyContent(current);
  const completedCount = doneCount + pendingProgress;
  const total = completedCount + shown.length;
  const answer = async (result: "good" | "again") => {
    if (saving.current) return;
    saving.current = true;
    const [, ...rest] = remaining;
    const enqueue = result === "again" && canRetry;
    const nextQueue = enqueue ? [...rest, current.id] : rest;
    setPendingAnswer({ queue: nextQueue, result });
    if (rest.length > 0) setFlipped(false);

    try {
      const saved = await grade.mutateAsync({ card: current, result });
      if (isNewCard(current) && saved.last_reviewed_at) {
        const savedDay = tokyoDayStart(new Date(saved.last_reviewed_at)).toISOString();
        const ids = readDailyNewCards(scope, savedDay);
        if (newProgress?.day === savedDay) newProgress.ids.forEach((id) => ids.add(id));
        ids.add(saved.id);
        saveDailyNewCards(scope, savedDay, ids);
        setNewProgress({ day: savedDay, ids });
      }
      if (enqueue) setRetryIds(ids => new Set(ids).add(current.id));
      if (rest.length === 0) setFlipped(false);
      setQueue(nextQueue);
      if (!groups.reviewed.length && saved.last_reviewed_at) {
        toast.success("今日打卡成功！今天又向前走了一步。", {id:"daily-checkin"});
      }
      setDoneCount((n) => n + 1);
      if (result === "good") setCorrectCount((count) => count + 1);
      if (!nextQueue.length) void refreshReviews();
    } catch {
      // The mutation shows the error. Return to the unsaved card's answer.
      setFlipped(true);
    } finally {
      saving.current = false;
      setPendingAnswer(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="今日复习"
        sub={`剩余 ${shown.length}${pendingAnswer ? " · 正在保存" : ""}`}
        right={
          <Button
            variant="ghost"
            size="touch"
            disabled={!!pendingAnswer}
            onClick={() => {
              setQueue(null);
              if (doneCount > 0) void refreshReviews();
            }}
          >
            结束
          </Button>
        }
      />
      <Progress value={(completedCount / total) * 100} className="mb-4 h-2" />
      <PracticeCard
        card={current}
        deck={cards}
        content={{ ...details, picture: details.picture ?? pictures.get(current.word) }}
        mode={promptMode}
        flipped={flipped}
        onFlip={() => setFlipped((value) => !value)}
      />

      {flipped ? (
        <div className="review-actions z-10 grid grid-cols-2 gap-x-3 gap-y-1.5 bg-background py-3">
          <Button
            variant="again"
            size="xl"
            disabled={!!pendingAnswer}
            onClick={() => void answer("again")}
          >
            <RotateCcw />
            没记住
          </Button>
          <Button size="xl" disabled={!!pendingAnswer} onClick={() => void answer("good")}>
            <Check />
            记住了
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            {canRetry ? "轮末重练一次 · 明天复习" : <>没记住 → {MISS_DAYS} 天后</>}
          </p>
          <p className="text-center text-xs text-muted-foreground">
            记住了 → {nextIntervalDays(current.stage)} 天后
          </p>
        </div>
      ) : (
        <Button variant="soft" size="xl" className="mt-5 w-full" onClick={() => setFlipped(true)}>
          显示答案
        </Button>
      )}
    </div>
  );
}
