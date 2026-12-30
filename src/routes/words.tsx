import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useDevicePictures } from "@/lib/devicePictures";
import { Images, Plus, Search, Trash2 } from "lucide-react";
import { PictureGallery } from "@/components/PictureGallery";
import { PageHeader } from "@/components/AppShell";
import { SharedCatalog } from "@/components/SharedCatalog";
import { WordRow } from "@/components/WordRow";
import { LanguageCredits } from "@/components/LanguageCredits";
import { useExtendedDictionary } from "@/lib/useEnglish";
import { englishFor } from "@/lib/english";
import { meaningPicture } from "@/lib/meaningPictures";
import { stopSpeaking } from "@/lib/speech";
import { CardFormDialog } from "@/components/CardFormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCardActions, useCards } from "@/lib/useCards";
import { CARD_PAGE_SIZE as PAGE_SIZE, splitPicture, type Card } from "@/lib/cards";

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
  const { cards, loading, scope, mode } = useCards();
  const [shared,setShared]=useState(false);
  useEffect(()=>{if(window.location.hash==="#shared") setShared(true)},[mode]);
  const sharedView=mode==="cloud" && shared;
  function switchView(next:boolean){
    stopSpeaking();
    setShared(next);
    window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search+(next?"#shared":""));
  }
  const { pictures: device, loadPack } = useDevicePictures(scope);
  const packInput = useRef<HTMLInputElement>(null);
  const { add, update, remove } = useCardActions();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Card | null>(null);
  const [open, setOpen] = useState(false);
  const [pictures, setPictures] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const edit = (card: Card) => {
    setEditing(card);
    setOpen(true);
  };

  const searchEnglish = /[A-Za-zæðŋθˈˌ\u0250-\u02AF]/u.test(q.normalize("NFKC"));
  const expandedLexicon = useExtendedDictionary(searchEnglish);
  useEffect(() => stopSpeaking, [pictures]);

  const list = useMemo(() => {
    const s = q.normalize("NFKC").trim().toLowerCase();
    if (!s) return cards;
    return cards.filter((c) => {
      const { text, picture } = splitPicture(c.example_zh);
      const hint = picture ?? device.get(c.word) ?? meaningPicture(c);
      const english = searchEnglish ? englishFor(c, expandedLexicon) : undefined;
      return [
        c.word,
        c.reading,
        c.meaning,
        c.example,
        text,
        hint?.[0],
        english?.text,
        english && `/${english.ipa}/`,
      ].some((f) => f?.normalize("NFKC").toLowerCase().includes(s));
    });
  }, [cards, q, device, searchEnglish, expandedLexicon]);

  return (
    <div>
      <PageHeader
        title="词库"
        sub={sharedView?"登录后可查看共享内容":cards.length+" 个单词"}
        right={!sharedView && (
          <Button
            size="touch"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus />
            添加
          </Button>
        )}
      />
      {mode==="local" && shared && !loading && <section className="paper mb-4 space-y-3 rounded-2xl p-4">
        <h2 className="font-semibold">共享词库</h2>
        <p className="text-sm text-muted-foreground">登录后可浏览配图、例句和发音，挑选想学的词。下方是本机词库。</p>
        <Button size="touch" asChild className="w-full"><Link to="/auth" hash="shared">登录或注册后查看共享词库</Link></Button>
      </section>}
      {mode==="cloud" && <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="切换词库">
        <Button size="touch" aria-pressed={!sharedView} variant={sharedView?"soft":"default"} onClick={()=>switchView(false)}>我的词库</Button>
        <Button size="touch" aria-pressed={sharedView} variant={sharedView?"default":"soft"} onClick={()=>switchView(true)}>共享词库</Button>
      </div>}
      {sharedView?<SharedCatalog scope={scope} key={scope} mine={cards}/>:<>
      <div className="relative mb-4">
        <Search className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="搜索日语、中文、英语或音标…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setLimit(PAGE_SIZE);
          }}
          className="h-12 rounded-xl pl-12 text-base"
          aria-label="搜索"
        />
      </div>
      <div role="group" aria-label="词库视图" className="mb-4 grid grid-cols-2 gap-2">
        <Button
          variant={pictures ? "soft" : "default"}
          size="touch"
          aria-pressed={!pictures}
          disabled={loading}
          onClick={() => setPictures(false)}
        >
          全部单词
        </Button>
        <Button
          variant={pictures ? "default" : "soft"}
          size="touch"
          aria-pressed={pictures}
          disabled={loading}
          onClick={() => setPictures(true)}
        >
          <Images aria-hidden="true" />
          全部图卡
        </Button>
      </div>
      {loading ? (
        <p className="text-muted-foreground">加载中…</p>
      ) : pictures ? (
        <>
          <PictureGallery cards={list} edit={edit} device={device} />
          <div className="my-5 text-center text-xs text-muted-foreground">
            <Button variant="ghost" size="touch" onClick={() => packInput.current?.click()}>
              导入本机配图包
            </Button>
            <input
              hidden
              ref={packInput}
              type="file"
              accept=".json,application/json"
              aria-label="选择配图包"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                try {
                  if (file.size > 2_000_000) throw new Error();
                  const size = loadPack(await file.text());
                  toast.success(`本机已载入 ${size} 条配图，按单词自动匹配`);
                } catch {
                  toast.error("无法读取配图包，请检查文件格式和本机存储空间");
                }
              }}
            />
            <p>配图包仅保存在本机浏览器，不修改云端词卡。</p>
          </div>
        </>
      ) : list.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">没有找到匹配的单词</p>
      ) : (
        <ul className="space-y-2">
          {list.slice(0, limit).map((c) => (
            <WordRow deck={cards} key={c.id} card={c} edit={edit} device={device} />
          ))}
          {limit < list.length && (
            <li>
              <Button
                variant="soft"
                size="touch"
                className="w-full"
                onClick={() => setLimit(limit + PAGE_SIZE)}
              >
                加载更多（还有 {list.length - limit} 个）
              </Button>
            </li>
          )}
        </ul>
      )}
      </>}
      <LanguageCredits />
      <CardFormDialog
        open={open}
        onOpenChange={setOpen}
        card={editing}
        onSubmit={async (v) => {
          if (editing) await update.mutateAsync({ id: editing.id, patch: v });
          else await add.mutateAsync(v);
        }}
        footer={
          editing && (
            <Button
              type="button"
              variant="again"
              size="touch"
              className="w-full"
              onClick={async () => {
                if (!confirm(`确定删除「${editing.word}」吗？`)) return;
                await remove.mutateAsync(editing.id);
                setOpen(false);
              }}
            >
              <Trash2 />
              删除
            </Button>
          )
        }
      />
    </div>
  );
}
