import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/AppShell";
import { SpeakButton } from "@/components/SpeakButton";
import { Button } from "@/components/ui/button";
import { CARD_PAGE_SIZE as PAGE_SIZE, spoken, type Card } from "@/lib/cards";
import { studyContent } from "@/lib/study";
import { useEnglish } from "@/lib/useEnglish";
import { Contrasts, EnglishLine } from "@/components/WordSupport";
import { displayMeaning } from "@/lib/english";
import { useCardActions, useCards } from "@/lib/useCards";
import { useDevicePictures } from "@/lib/devicePictures";
import { PictureThumbnail } from "@/components/PictureThumbnail";

export const Route = createFileRoute("/mistakes")({
  head: () => ({
    meta: [
      { title: "错题本 · 我的日语词库" },
      { name: "description", content: "复习时忘记过的日语单词，按出错次数排列。" },
      { property: "og:title", content: "错题本 · 我的日语词库" },
      { property: "og:description", content: "忘记过的单词集中复习。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MistakesPage,
});

function MistakeMeaning({ card, meaning }: { card: Card; meaning: string }) {
  const english = useEnglish(card);
  return (
    <div className="mt-1 space-y-1.5">
      <p className="break-words text-sm">{displayMeaning(meaning, english)}</p>
      <EnglishLine entry={english} />
    </div>
  );
}

function MistakesPage() {
  const { cards, loading, scope } = useCards();
  const { pictures } = useDevicePictures(scope);
  const { update } = useCardActions();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const list = useMemo(
    () => cards.filter((c) => c.wrong_count > 0).sort((a, b) => b.wrong_count - a.wrong_count),
    [cards],
  );
  return (
    <div>
      <PageHeader
        title="错题本"
        sub={loading ? "加载中…" : `共 ${list.length} 个错题 · 复习时点过「没记住」的单词`}
      />
      {loading ? (
        <p className="text-muted-foreground">加载中…</p>
      ) : list.length === 0 ? (
        <div className="paper rounded-3xl p-8 text-center text-muted-foreground">
          还没有错题，继续保持！
        </div>
      ) : (
        <ul className="space-y-2">
          {list.slice(0, limit).map((c) => {
            const content = studyContent(c);
            return (
              <li key={c.id} className="paper rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1 break-words">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span lang="ja" className="font-jp text-xl font-bold">
                        {c.word}
                      </span>
                      {c.reading !== c.word && (
                        <span lang="ja" className="text-sm text-primary">
                          {c.reading}
                        </span>
                      )}
                    </div>
                    <MistakeMeaning card={c} meaning={content.meaning} />
                    {content.example && (
                      <p lang="ja" className="font-jp mt-2 text-sm text-muted-foreground">
                        {content.example}
                      </p>
                    )}
                    {content.exampleReading && (
                      <p lang="ja" className="font-jp mt-1 text-sm text-muted-foreground">
                        {content.exampleReading}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive">
                      错 {c.wrong_count} 次
                    </span>
                    <SpeakButton text={spoken(c, c.reading || c.word, "word")} />
                    <PictureThumbnail card={c} device={pictures} />
                  </div>
                </div>
                {content.note && (
                  <div className="mt-2 min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere] text-pretty">
                    <p className="text-balance">【{content.note}】</p>
                    {content.context && (
                      <p lang="ja" className="font-jp mt-1 whitespace-pre-line text-pretty [line-break:strict] [overflow-wrap:anywhere]">
                        {content.context}
                      </p>
                    )}
                  </div>
                )}
                <div className="mt-2">
                  <Contrasts card={c} />
                </div>
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="soft"
                    size="touch"
                    className="flex-1"
                    onClick={() =>
                      update.mutate({ id: c.id, patch: { due_at: new Date().toISOString() } })
                    }
                  >
                    加入今日复习
                  </Button>
                  <Button
                    variant="ghost"
                    size="touch"
                    onClick={() => update.mutate({ id: c.id, patch: { wrong_count: 0 } })}
                  >
                    移出错题
                  </Button>
                </div>
              </li>
            );
          })}
          {limit < list.length && (
            <li>
              <Button
                variant="soft"
                size="touch"
                className="w-full"
                onClick={() => setLimit((n) => n + PAGE_SIZE)}
              >
                加载更多（还有 {list.length - limit} 个）
              </Button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
