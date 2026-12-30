import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useCardActions } from "@/lib/useCards";
import { cloudRepo } from "@/lib/store";
import { cardKey, CARD_PAGE_SIZE, type Card, type CardInput } from "@/lib/cards";
import { WordRow } from "./WordRow";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { stopSpeaking } from "@/lib/speech";
import { pictureFor } from "@/lib/meaningPictures";

function displayCard(item: CardInput): Card {
  return {
    ...item,
    id: "shared:" + cardKey(item),
    stage: 0,
    correct_count: 0,
    wrong_count: 0,
    last_result: null,
    last_reviewed_at: null,
    due_at: "",
    updated_at: "",
    created_at: "",
  };
}

export function SharedCatalog({ mine, scope }: { mine: readonly Card[]; scope: string }) {
  const { bulkAdd } = useCardActions();
  const [cards, setCards] = useState<Card[]>([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [owner, setOwner] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState("");
  const [illustrated, setIllustrated] = useState(false);
  const [limit, setLimit] = useState(CARD_PAGE_SIZE);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    setCards([]);
    setLimit(CARD_PAGE_SIZE);
    async function sync() {
      const seen = new Map<string, Card>();
      const repo = cloudRepo(scope);
      // Initialize the publisher once, then fetch small ordered batches.
      let page = 0;
      while (active) {
        const count = page === 0 ? 1 : 3;
        const results = await Promise.all(
          Array.from({length: count}, (_, i) => repo.catalog!(page + i))
        );
        if (!active) return;
        for (const result of results) {
          setOwner(result.owner);
          for (const item of result.items) seen.set(cardKey(item), displayCard(item));
          if (!result.more) break;
        }
        setCards([...seen.values()]);
        if (results.some(r => !r.more)) break;
        page += count;
      }
    }
    void sync()
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      stopSpeaking();
    };
  }, [scope, refresh]);
  const known = useMemo(() => new Set(mine.map(cardKey)), [mine]);
  const shown = useMemo(() => {
    const needle = query.normalize("NFKC").trim().toLowerCase();
    return cards.filter(
      (c) =>
        (!illustrated || pictureFor(c)) &&
        (!needle ||
          [c.word, c.reading, c.meaning, c.example, c.example_zh.split("【")[0]].some((f) =>
            f?.normalize("NFKC").toLowerCase().includes(needle),
          )),
    );
  }, [cards, query, illustrated]);
  const visible = shown.slice(0, limit);
  const fresh = visible.filter((c) => !known.has(cardKey(c)));
  function save(list: Card[]) {
    if (owner || bulkAdd.isPending || !list.length) return;
    bulkAdd.mutate(
      list.map(({ word, reading, meaning, example, example_zh }) => ({
        word,
        reading,
        meaning,
        example,
        example_zh,
      })),
      {
        onSuccess: ({ added }) =>
          toast.success("已加入我的词库 " + added + " 个，复习进度独立记录。"),
      },
    );
  }
  return (
    <section aria-label="共享词库">
      <div className="mb-4 rounded-2xl bg-primary/5 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-primary">
            {owner ? "共享预览" : "共享词库"} · {cards.length} 个词
          </h2>
          <Button
            size="sm"
            variant="ghost"
            disabled={loading}
            onClick={() => setRefresh((n) => n + 1)}
          >
            刷新
          </Button>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {owner
            ? "新增词条自动共享。课堂来源和学习记录仅自己可见。请勿将私人信息写进词义或例句。释义加【私密】可排除整条，已保存的副本会保留。"
            : "点词条查看例句，点图片放大。加入我的词库后即可独立复习，已有词不会被覆盖。"}
        </p>
      </div>
      <Input
        type="search"
        aria-label="搜索共享词库"
        placeholder="搜索单词、读音、释义和例句"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setLimit(CARD_PAGE_SIZE);
        }}
        className="h-12 rounded-xl"
      />
      <div className="my-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <label className="flex min-h-10 items-center gap-2">
          <input
            type="checkbox"
            checked={illustrated}
            onChange={(e) => {
              setIllustrated(e.target.checked);
              setLimit(CARD_PAGE_SIZE);
            }}
          />
          只看有图的词
        </label>
        <span role="status">
          {loading ? "同步中…" : error ? "同步中断" : "共 " + shown.length + " 个"}
        </span>
      </div>
      {error && (
        <p role="alert" className="mb-3 text-sm">
          共享词库未能完整加载，请稍后刷新。个人词库不受影响。
        </p>
      )}
      {!owner && fresh.length > 0 && (
        <Button
          className="mb-3 w-full"
          size="touch"
          disabled={bulkAdd.isPending}
          onClick={() => save(fresh)}
        >
          加入当前已显示的新词（{fresh.length} 个）
        </Button>
      )}
      <ul className="space-y-2">
        {visible.map((c) => (
          <WordRow
            key={c.id}
            card={c}
            deck={cards}
            sharedAction={
              owner ? undefined : (
                <Button
                  className="w-full"
                  variant="soft"
                  disabled={bulkAdd.isPending || known.has(cardKey(c))}
                  onClick={() => save([c])}
                >
                  {known.has(cardKey(c)) ? "已在我的词库" : "加入我的词库"}
                </Button>
              )
            }
          />
        ))}
      </ul>
      {!loading && !error && !shown.length && (
        <p className="py-6 text-center text-muted-foreground">没有匹配的共享词条</p>
      )}
      {shown.length > limit && (
        <Button
          size="touch"
          variant="soft"
          className="mt-4 w-full"
          onClick={() => setLimit((n) => n + CARD_PAGE_SIZE)}
        >
          加载更多（还有 {shown.length - limit} 个）
        </Button>
      )}
    </section>
  );
}
