import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, RotateCcw, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { SpeakButton } from "@/components/SpeakButton";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useCardActions, useCards } from "@/lib/useCards";
import { isDue, nextIntervalDays } from "@/lib/srs";
import { SEED_CARDS } from "@/lib/seed";
import type { Card } from "@/lib/cards";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "今日复习 · 我的日语词库" },
      { name: "description", content: "按 1/2/4/7/15/30 天间隔复习日语单词，翻卡查看读音、意思和例句。" },
      { property: "og:title", content: "今日复习 · 我的日语词库" },
      { property: "og:description", content: "按间隔复习日语单词的闪卡。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReviewPage,
});

function ReviewPage() {
  const { cards, loading, mode } = useCards();
  const { grade, bulkAdd } = useCardActions();
  const [queue, setQueue] = useState<string[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const due = useMemo(() => cards.filter((c) => isDue(c)).sort((a, b) => a.due_at.localeCompare(b.due_at)), [cards]);

  if (loading) return <PageHeader title="今日复习" sub="加载中…" />;

  if (cards.length === 0) {
    return (
      <div>
        <PageHeader title="今日复习" />
        <div className="paper rounded-3xl p-6 text-center">
          <p className="text-lg font-semibold">词库还是空的</p>
          <p className="mt-2 text-sm text-muted-foreground">可以先导入 30 个示例词，或去「词库」添加自己的单词。</p>
          <Button size="touch" className="mt-5 w-full" disabled={bulkAdd.isPending} onClick={() => bulkAdd.mutate(SEED_CARDS)}>导入 30 个示例词</Button>
        </div>
      </div>
    );
  }

  const current: Card | undefined = queue ? byId.get(queue[0] ?? "") : undefined;

  if (!queue || (queue.length === 0 && doneCount === 0)) {
    return (
      <div>
        <PageHeader title="今日复习" sub={mode === "cloud" ? "已登录 · 云端同步" : "本机模式 · 登录后可云端保存"} />
        <div className="paper rounded-3xl p-6">
          <p className="text-sm text-muted-foreground">今天待复习</p>
          <p className="mt-1 text-6xl font-bold text-primary">{due.length}</p>
          <p className="mt-2 text-sm text-muted-foreground">共 {cards.length} 个单词</p>
          <Button size="xl" className="mt-6 w-full" disabled={due.length === 0}
            onClick={() => { setQueue(due.map((c) => c.id)); setFlipped(false); setDoneCount(0); }}>
            {due.length ? "开始复习" : "今天已全部完成"}
          </Button>
          {due.length === 0 && (
            <Button asChild variant="soft" size="touch" className="mt-3 w-full"><Link to="/words">浏览词库</Link></Button>
          )}
        </div>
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
          <p className="mt-1 text-muted-foreground">本轮共复习 {doneCount} 次</p>
          <Button size="touch" className="mt-6 w-full" onClick={() => setQueue(null)}>返回</Button>
        </div>
      </div>
    );
  }

  const total = doneCount + queue.length;
  const answer = (result: "good" | "again") => {
    grade.mutate({ card: current, result });
    const [, ...rest] = queue;
    setQueue(result === "again" ? [...rest, current.id] : rest);
    setDoneCount((n) => n + 1);
    setFlipped(false);
  };

  return (
    <div>
      <PageHeader title="今日复习" sub={`剩余 ${queue.length}`} right={
        <Button variant="ghost" size="touch" onClick={() => setQueue(null)}>结束</Button>
      } />
      <Progress value={(doneCount / total) * 100} className="mb-4 h-2" />

      <div className="flip" onClick={() => setFlipped((f) => !f)} role="button" aria-label={flipped ? "翻回正面" : "点击翻看答案"} tabIndex={0}>
        <div className={`flip-inner relative min-h-[22rem] ${flipped ? "is-flipped" : ""}`}>
          <div className="flip-face paper absolute inset-0 flex flex-col items-center justify-center rounded-3xl p-6">
            <p lang="ja" className="font-jp text-center text-5xl font-bold leading-tight">{current.word}</p>
            <p className="mt-6 text-sm text-muted-foreground">点击卡片查看答案</p>
          </div>
          <div className="flip-face flip-back paper absolute inset-0 flex flex-col rounded-3xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p lang="ja" className="font-jp text-4xl font-bold">{current.word}</p>
                <p lang="ja" className="mt-1 text-lg text-primary">{current.reading}</p>
              </div>
              <SpeakButton text={current.reading || current.word} label="朗读单词" />
            </div>
            <p className="mt-4 text-xl font-medium">{current.meaning}</p>
            {current.example && (
              <div className="mt-auto rounded-2xl bg-muted p-4">
                <div className="flex items-start justify-between gap-2">
                  <p lang="ja" className="font-jp text-lg leading-relaxed">{current.example}</p>
                  <SpeakButton text={current.example} label="朗读例句" size="icon" />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{current.example_zh}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {flipped ? (
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="again" size="xl" onClick={() => answer("again")}><RotateCcw />忘记了</Button>
          <Button size="xl" onClick={() => answer("good")}><Check />记住了</Button>
          <p className="col-span-2 text-center text-xs text-muted-foreground">记住了 → {nextIntervalDays(current.stage)} 天后再复习</p>
        </div>
      ) : (
        <Button variant="soft" size="xl" className="mt-5 w-full" onClick={() => setFlipped(true)}>显示答案</Button>
      )}
    </div>
  );
}
