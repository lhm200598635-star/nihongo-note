import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { revisions } from "@/lib/revisions";
import { useCards, useRepo } from "@/lib/useCards";
import { Button } from "./ui/button";

export function RevisionImport() {
  const { cards, scope, loading } = useCards();
  const { repo, key } = useRepo();
  const client = useQueryClient();
  const picker = useRef<HTMLInputElement>(null);
  const [batch, setBatch] = useState<ReturnType<typeof revisions>>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function apply() {
    if (!batch || busy) return;
    const total = batch.ready.length;
    const queue = batch.ready.slice();
    setBusy(true);
    let done = 0;
    const failed: string[] = [];
    try {
      const worker = async () => {
        for (let row = queue.shift(); row; row = queue.shift()) {
          try {
            await repo.update(row.id, row.patch, row.updated_at);
            done++;
          } catch {
            failed.push(row.word);
          }
          setMessage("已处理 " + (done + failed.length) + " / " + total);
        }
      };
      await Promise.all(Array.from({ length: 5 }, worker));
      await client.invalidateQueries({ queryKey: key });
      setMessage("已更新 " + done + " 张，跳过 " + batch.skipped + " 张，失败 " + failed.length +
        " 张" + (failed.length ? "。请刷新后重试。未写入词条包括 " + failed.slice(0, 6).join("、") : ""));
    } finally {
      setBusy(false);
      setBatch(undefined);
    }
  }
  return (
    <div className="mt-4 border-t pt-3 text-sm">
      <p className="text-xs text-muted-foreground">校对文件只会更新当前词库中版本一致的词卡。保留复习记录，建议先导出备份。</p>
      <input ref={picker} hidden type="file" accept=".json" onChange={async e => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        setBatch(undefined);
        setMessage("");
        try {
          if (file.size > 16 * 1024 * 1024) throw new Error("校对文件过大");
          setBatch(revisions(await file.text(), scope, cards));
        } catch (error) {
          setMessage(error instanceof Error ? error.message : "校对文件读取失败");
        }
      }} />
      <Button size="touch" variant="outline" className="mt-2 w-full" disabled={busy || loading}
        onClick={() => picker.current?.click()}>选择词卡校对文件</Button>
      {batch && !busy && <div className="mt-2 space-y-2">
        <p>待更新 {batch.ready.length} 张，跳过 {batch.skipped} 张。仅使用可信文件。</p>
        <details><summary>查看词条及修改内容</summary>
          <ul className="max-h-48 overflow-auto break-words">
            {batch.ready.map(row => <li key={row.id} className="border-b py-1">
              <b>{row.word}</b> {Object.values(row.patch).join(" · ")}
            </li>)}
          </ul>
        </details>
        <Button disabled={!batch.ready.length} onClick={apply}>确认校对并保存</Button>
        <Button variant="ghost" onClick={() => setBatch(undefined)}>取消</Button>
      </div>}
      {message && <p role="status" className="mt-2">{message}</p>}
    </div>
  );
}
