import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageHeader } from "@/components/AppShell";
import { useCards, useReviewHistory } from "@/lib/useCards";
import { dailyPlan, readDailyNewCards } from "@/lib/study";
import { tokyoDayStart } from "@/lib/history";
import { useReviewDay } from "@/lib/useReviewDay";
import { MASTERED_STAGE } from "@/lib/srs";

export const Route = createFileRoute("/stats")({
  head: () => ({
    meta: [
      { title: "学习统计 · 我的日语词库" },
      { name: "description", content: "查看单词总数、今日复习、掌握程度与正确率。" },
      { property: "og:title", content: "学习统计 · 我的日语词库" },
      { property: "og:description", content: "你的日语单词学习进度。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StatsPage,
});

function StatsPage() {
  const { cards, scope } = useCards();
  const { events } = useReviewHistory();
  const now = useReviewDay();
  const s = useMemo(() => {
    const plan = dailyPlan(cards, now, readDailyNewCards(scope, tokyoDayStart(now).toISOString()), events);
    const correct = cards.reduce((n, c) => n + c.correct_count, 0);
    const wrong = cards.reduce((n, c) => n + c.wrong_count, 0);
    const stages = Array.from(
      { length: MASTERED_STAGE + 1 },
      (_, i) => cards.filter((c) => c.stage === i).length,
    );
    return {
      total: cards.length,
      due: plan.round.length,
      allDue: plan.due.length,
      old: plan.regular.length,
      missed: plan.mistakes.length,
      fresh: plan.newCards.length,
      today: plan.completed,
      mastered: stages[MASTERED_STAGE] ?? 0,
      accuracy: correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : null,
      mistakes: cards.filter((c) => c.wrong_count > 0).length,
      stages,
    };
  }, [cards, now, scope, events]);
  const max = Math.max(1, ...s.stages);
  const tiles = [
    ["单词总数", s.total],
    ["今日计划剩余", s.due],
    ["词库待学总数", s.allDue],
    ["今日已复习", s.today],
    ["已掌握", s.mastered],
    ["正确率", s.accuracy === null ? "—" : `${s.accuracy}%`],
    ["错题", s.mistakes],
  ] as const;
  const stageLabel = (i: number) =>
    i === 0 ? "初学/重学" : i === MASTERED_STAGE ? "已掌握" : `连对 ${i} 次`;
  return (
    <div>
      <PageHeader title="学习统计" />
      <div className="grid grid-cols-2 gap-3">
        {tiles.map(([k, v]) => (
          <div key={k} className="paper rounded-2xl p-4">
            <p className="text-sm text-muted-foreground">{k}</p>
            <p className="mt-1 text-3xl font-bold text-primary">{v}</p>
            {k === "正确率" && (
              <p className="mt-1 text-xs text-muted-foreground">按当前词卡累计作答次数计算，含重练</p>
            )}
            {k === "词库待学总数" && (
              <p className="mt-1 text-xs text-muted-foreground">
                含到期旧词和待学新词，不限每日计划
              </p>
            )}
            {k === "今日计划剩余" && (
              <p className="mt-1 text-sm text-muted-foreground">
                新词 {s.fresh} · 到期旧词 {s.old} · 错题 {s.missed}
              </p>
            )}
          </div>
        ))}
      </div>
      <div className="paper mt-4 rounded-2xl p-4">
        <p className="mb-3 font-semibold">记忆阶段分布</p>
        <ul className="space-y-2">
          {s.stages.map((n, i) => (
            <li key={i} className="flex items-center gap-3 text-sm">
              <span className="w-16 shrink-0 text-muted-foreground">{stageLabel(i)}</span>
              <div className="h-3 flex-1 rounded-full bg-muted">
                <div
                  className="h-3 rounded-full bg-primary"
                  style={{ width: `${(n / max) * 100}%` }}
                />
              </div>
              <span className="w-8 text-right">{n}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
