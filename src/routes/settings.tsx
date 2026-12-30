import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { Copy, Download, KeyRound, LogOut, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { RevisionImport } from "@/components/RevisionImport";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { parseImport } from "@/lib/cards";
import { localCards } from "@/lib/store";
import { useCardActions, useCards } from "@/lib/useCards";
import { createApiKey } from "@/lib/api-keys.functions";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "我的 · 我的日语词库" },
      { name: "description", content: "账号、云端同步、JSON 导入导出与安装到 iPhone 主屏幕。" },
      { property: "og:title", content: "我的 · 我的日语词库" },
      { property: "og:description", content: "账号与数据设置。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="paper mb-4 rounded-3xl p-5">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function SettingsPage() {
  const { session } = useAuth();
  const { cards, mode } = useCards();
  const { bulkAdd } = useCardActions();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");

  async function doImport(raw: string) {
    try {
      const items = parseImport(raw);
      if (!items.length) { toast.error("没有可导入的内容"); return; }
      const r = await bulkAdd.mutateAsync(items);
      toast.success(`已导入 ${r.added} 个，跳过重复 ${r.skipped} 个`);
      setText("");
    } catch (e) {
      toast.error(e instanceof Error && e.message ? `格式有误：${e.message.slice(0, 80)}` : "格式有误");
    }
  }

  function doExport() {
    const blob = new Blob([JSON.stringify({ app: "jpnote", version: 1, exported_at: new Date().toISOString(), cards }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `japanese-vocab-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function signOut() {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    toast.success("已退出登录");
  }

  const localCount = session ? localCards().length : 0;

  return (
    <div>
      <PageHeader title="我的" />
      <Section title="账号">
        {session ? (
          <>
            <p className="text-sm">已登录：<span className="font-medium">{session.user.email}</span></p>
            <p className="mt-1 text-xs text-muted-foreground">学习记录仅自己可见。只有共享词库的发布账号会自动分享词条，其他账号的词库保持私密。</p>
            {localCount > 0 && (
              <Button variant="soft" size="touch" className="mt-3 w-full" onClick={() => doImport(JSON.stringify(localCards()))}>
                <Upload />把本机的 {localCount} 个单词合并到云端
              </Button>
            )}
            <Button variant="ghost" size="touch" className="mt-2 w-full" onClick={signOut}><LogOut />退出登录</Button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">当前为本机模式：单词只保存在这台设备的浏览器里。登录后可在多台设备间同步。</p>
            <Button asChild size="touch" className="mt-3 w-full"><Link to="/auth">邮箱登录 / 注册</Link></Button>
          </>
        )}
      </Section>

      <Section title="导入 / 导出">
        <p className="mb-2 text-xs text-muted-foreground">支持 JSON（本应用导出的文件或单词数组），或每行一个：单词|读音|中文|例句|例句翻译。重复的单词会跳过。</p>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="粘贴 JSON 或 单词|读音|中文|例句|翻译" className="min-h-24 text-base" lang="ja" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            size="touch"
            className="disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 disabled:shadow-none"
            disabled={!text.trim() || bulkAdd.isPending}
            onClick={() => doImport(text)}
          >
            导入文本
          </Button>
          <Button variant="soft" size="touch" onClick={() => fileRef.current?.click()}>选择 JSON 文件</Button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json,.txt" className="hidden"
          onChange={async (e) => { const f = e.target.files?.[0]; if (f) await doImport(await f.text()); e.target.value = ""; }} />
        <Button variant="outline" size="touch" className="mt-2 w-full" onClick={doExport}><Download />导出全部 {cards.length} 个单词（JSON）</Button>
        <RevisionImport key={session?.user.id ?? "local"} />
      </Section>

      {mode === "cloud" && <ApiSection />}

      <Section title="安装到 iPhone 主屏幕">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>用 Safari 打开本网站</li>
          <li>点击底部的「分享」按钮</li>
          <li>选择「添加到主屏幕」</li>
        </ol>
        <p className="mt-2 text-xs text-muted-foreground">发音使用系统自带的日语语音；如没有声音，请检查静音开关，并在「设置 › 辅助功能 › 朗读内容 › 声音」中下载日语语音。</p>
      </Section>
    </div>
  );
}

function ApiSection() {
  const create = useServerFn(createApiKey);
  const [newKey, setNewKey] = useState<string | null>(null);
  const keys = useQuery({
    queryKey: ["api-keys"],
    queryFn: async () => {
      const { data, error } = await supabase.from("api_keys").select("id,prefix,label,created_at,last_used_at").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const endpoint = typeof window === "undefined" ? "/api/public/vocab-import" : `${window.location.origin}/api/public/vocab-import`;

  return (
    <Section title="导入接口（API）">
      <p className="text-sm text-muted-foreground">用个人密钥从脚本或其他工具向你的云端词库批量添加单词。目前没有与 ChatGPT 的自动同步，需要你自己调用此接口。</p>
      <Button variant="soft" size="touch" className="mt-3 w-full" onClick={async () => {
        try { const r = await create({ data: { label: "" } }); setNewKey(r.key); void keys.refetch(); }
        catch (e) { toast.error(e instanceof Error ? e.message : "创建失败"); }
      }}><KeyRound />生成新密钥</Button>
      {newKey && (
        <div className="mt-3 rounded-xl bg-primary-soft p-3">
          <p className="text-xs font-semibold text-accent-foreground">请立即复制，此密钥只显示一次：</p>
          <code className="mt-1 block break-all text-xs">{newKey}</code>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => { void navigator.clipboard.writeText(newKey); toast.success("已复制"); }}><Copy />复制</Button>
        </div>
      )}
      <ul className="mt-3 space-y-2">
        {keys.data?.map((k) => (
          <li key={k.id} className="flex items-center justify-between rounded-xl bg-muted px-3 py-2 text-sm">
            <span><code>{k.prefix}…</code><span className="ml-2 text-xs text-muted-foreground">{k.last_used_at ? `上次使用 ${new Date(k.last_used_at).toLocaleDateString()}` : "未使用"}</span></span>
            <Button variant="ghost" size="icon" aria-label="删除密钥" onClick={async () => {
              if (!confirm("删除后使用此密钥的工具将无法导入，确定？")) return;
              await supabase.from("api_keys").delete().eq("id", k.id); void keys.refetch();
            }}><Trash2 /></Button>
          </li>
        ))}
      </ul>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer py-2 font-medium">接口说明</summary>
        <div className="space-y-2 text-xs text-muted-foreground">
          <p><b>POST</b> <code className="break-all">{endpoint}</code></p>
          <p>请求头：<code>Authorization: Bearer 你的密钥</code></p>
          <p>请求体（JSON）：</p>
          <pre className="overflow-x-auto rounded-lg bg-muted p-2">{`{"cards":[{"word":"矛盾","reading":"むじゅん",
 "meaning":"矛盾","example":"説明に矛盾がある。",
 "example_zh":"说明存在矛盾。"}]}`}</pre>
          <p>或纯文本，每行：<code>单词|读音|中文|例句|翻译</code></p>
          <p>每次最多 1000 个，已存在的单词（单词+读音相同）会跳过。返回：<code>{`{"received":1,"added":1,"skipped":0}`}</code>。密钥错误返回 401。</p>
          <pre className="overflow-x-auto rounded-lg bg-muted p-2">{`curl -X POST ${endpoint} \\
  -H "Authorization: Bearer jpn_..." \\
  -H "Content-Type: application/json" \\
  -d '{"cards":[{"word":"推奨","reading":"すいしょう","meaning":"推荐"}]}'`}</pre>
        </div>
      </details>
    </Section>
  );
}
