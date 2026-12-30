import { useEffect, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cardInputSchema, preservePicture, splitExampleReading, splitPicture, type Card, type CardInput } from "@/lib/cards";

const EMPTY: CardInput = { word: "", reading: "", meaning: "", example: "", example_zh: "" };

export function CardFormDialog({
  open, onOpenChange, card, onSubmit, footer,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  card?: Card | null;
  onSubmit: (v: CardInput) => Promise<void>;
  footer?: ReactNode;
}) {
  const [v, setV] = useState<CardInput>(EMPTY);
  const [exampleReading, setExampleReading] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    const { text, reading } = splitExampleReading(card?.example ?? "");
    setV(card ? { word: card.word, reading: card.reading, meaning: card.meaning, example: text, example_zh: splitPicture(card.example_zh).text } : EMPTY);
    setExampleReading(reading);
    setErr("");
  }, [open, card]);

  const field = (k: keyof CardInput, label: string, multi = false, lang?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={k} className="text-sm">{label}</Label>
      {multi ? (
        <Textarea id={k} lang={lang} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="min-h-16 text-base" />
      ) : (
        <Input id={k} lang={lang} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="h-12 text-base" />
      )}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl">
        <DialogHeader><DialogTitle>{card ? "编辑单词" : "添加单词"}</DialogTitle></DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const text = v.example.trim();
            const reading = exampleReading.trim();
            const example = text && reading ? `${text}\n【假名】${reading}` : text;
            const example_zh = preservePicture(v.example_zh, card, v.word, { reading: v.reading, example });
            const r = cardInputSchema.safeParse({ ...v, example, example_zh });
            if (!r.success) {
              if (r.error.issues[0]?.path[0] === "example_zh") {
                setErr("例句翻译和配图备注合计最多 1000 字");
                return;
              }
              setErr(r.error.issues[0]?.path[0] === "example" ? "例句和读音合计最多 1000 字" : "请填写单词（最多 200 字）");
              return;
            }
            setBusy(true);
            try { await onSubmit(r.data); onOpenChange(false); }
            catch (x) { setErr(x instanceof Error ? x.message : "保存失败"); }
            finally { setBusy(false); }
          }}
        >
          {field("word", "单词 *", false, "ja")}
          {field("reading", "读音（假名）", false, "ja")}
          {field("meaning", "中文意思")}
          <p className="text-xs leading-relaxed text-muted-foreground">仅发布账号会自动共享。私密内容请在释义中加【私密】，整张卡将不再展示。已被他人保存的副本会保留。</p>
          {field("example", "日语例句", true, "ja")}
          {v.example.trim() && (
            <div className="space-y-1.5">
              <Label htmlFor="example-reading" className="text-sm">例句读音（假名，可选）</Label>
              <Input id="example-reading" lang="ja" value={exampleReading}
                onChange={(event) => setExampleReading(event.target.value)} className="h-12 text-base" />
            </div>
          )}
          {field("example_zh", "例句翻译", true)}
          {card && splitPicture(card.example_zh).picture && v.word.trim() !== card.word.trim() && (
            <p className="text-sm text-muted-foreground">更改单词后会移除原来的配图。</p>
          )}
          {err && <p className="text-sm text-destructive">{err}</p>}
          <Button type="submit" size="touch" className="w-full" disabled={busy}>{busy ? "保存中…" : "保存"}</Button>
          {footer}
        </form>
      </DialogContent>
    </Dialog>
  );
}
