import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { PageHeader } from "@/components/AppShell";
import { useCards } from "@/lib/useCards";
import { INTERVALS_DAYS, MASTERED_STAGE, isDue, isSameDay } from "@/lib/srs";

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
  const { cards } = useCards();
  const s = useMemo(() => {
    const correct = cards.reduce((n, c) => n + c.correct_count, 0);
    const wrong = cards.reduce((n, c) => n + c.wrong_count, 0);
    const stages = Array.from({ length: MASTERED_STAGE + 1 }, (_, i) => cards.filter((c) => c.stage === i).length);
    return {
      total: cards.length,
      due: cards.filter((c) => isDue(c)).length,
      today: cards.filter((c) => isSameDay(c.last_reviewed_at)).length,
      mastered: stages[MASTERED_STAGE] ?? 0,
      accuracy: correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : 0,
      mistakes: cards.filter((c) => c.wrong_count > 0).length,
      stages,
    };
  }, [cards]);
  const max = Math.max(1, ...s.stages);
  const tiles = [
    ["单词总数", s.total], ["今日待复习", s.due], ["今日已复习", s.today],
    ["已掌握", s.mastered], ["正确率", `${s.accuracy}%`], ["错题", s.mistakes],
  ] as const;
  const stageLabel = (i: number) => (i === 0 ? "新词" : i === MASTERED_STAGE ? "掌握" : `${INTERVALS_DAYS[i - 1]}天`);
  return (
    <div>
      <PageHeader title="学习统计" />
      <div className="grid grid-cols-2 gap-3">
        {tiles.map(([k, v]) => (
          <div key={k} className="paper rounded-2xl p-4">
            <p className="text-sm text-muted-foreground">{k}</p>
            <p className="mt-1 text-3xl font-bold text-primary">{v}</p>
          </div>
        ))}
      </div>
      <div className="paper mt-4 rounded-2xl p-4">
        <p className="mb-3 font-semibold">记忆阶段分布</p>
        <ul className="space-y-2">
          {s.stages.map((n, i) => (
            <li key={i} className="flex items-center gap-3 text-sm">
              <span className="w-12 text-muted-foreground">{stageLabel(i)}</span>
              <div className="h-3 flex-1 rounded-full bg-muted">
                <div className="h-3 rounded-full bg-primary" style={{ width: `${(n / max) * 100}%` }} />
              </div>
              <span className="w-8 text-right">{n}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
