import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { SpeakButton } from "@/components/SpeakButton";
import { CardFormDialog } from "@/components/CardFormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCardActions, useCards } from "@/lib/useCards";
import { MASTERED_STAGE } from "@/lib/srs";
import type { Card } from "@/lib/cards";

export const Route = createFileRoute("/words")({
  head: () => ({
    meta: [
      { title: "词库 · 我的日语词库" },
      { name: "description", content: "搜索、添加、编辑和删除你的日语单词。" },
      { property: "og:title", content: "词库 · 我的日语词库" },
      { property: "og:description", content: "管理你的日语单词。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WordsPage,
});

function WordsPage() {
  const { cards, loading } = useCards();
  const { add, update, remove } = useCardActions();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Card | null>(null);
  const [open, setOpen] = useState(false);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return cards;
    return cards.filter((c) => [c.word, c.reading, c.meaning, c.example, c.example_zh].some((f) => f.toLowerCase().includes(s)));
  }, [cards, q]);

  return (
    <div>
      <PageHeader title="词库" sub={`${cards.length} 个单词`} right={
        <Button size="touch" onClick={() => { setEditing(null); setOpen(true); }}><Plus />添加</Button>
      } />
      <div className="relative mb-4">
        <Search className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" placeholder="搜索单词、读音、中文…" value={q} onChange={(e) => setQ(e.target.value)} className="h-12 rounded-xl pl-12 text-base" aria-label="搜索" />
      </div>
      {loading ? <p className="text-muted-foreground">加载中…</p> : list.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">没有找到匹配的单词</p>
      ) : (
        <ul className="space-y-2">
          {list.map((c) => (
            <li key={c.id} className="paper flex items-center gap-3 rounded-2xl p-3">
              <button className="min-h-12 flex-1 text-left" onClick={() => { setEditing(c); setOpen(true); }}>
                <div className="flex items-baseline gap-2">
                  <span lang="ja" className="font-jp text-xl font-bold">{c.word}</span>
                  <span lang="ja" className="text-sm text-primary">{c.reading}</span>
                  {c.stage >= MASTERED_STAGE && <span className="rounded-full bg-primary-soft px-2 text-xs text-accent-foreground">已掌握</span>}
                </div>
                <p className="text-sm text-muted-foreground">{c.meaning}</p>
              </button>
              <SpeakButton text={c.reading || c.word} />
            </li>
          ))}
        </ul>
      )}
      <CardFormDialog
        open={open}
        onOpenChange={setOpen}
        card={editing}
        onSubmit={async (v) => { editing ? await update.mutateAsync({ id: editing.id, patch: v }) : await add.mutateAsync(v); }}
        footer={editing && (
          <Button type="button" variant="again" size="touch" className="w-full" onClick={async () => {
            if (!confirm(`确定删除「${editing.word}」吗？`)) return;
            await remove.mutateAsync(editing.id); setOpen(false);
          }}><Trash2 />删除</Button>
        )}
      />
    </div>
  );
}
