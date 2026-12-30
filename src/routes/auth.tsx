import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "登录 · 我的日语词库" },
      { name: "description", content: "用邮箱登录，把你的日语词库安全保存到云端。" },
      { property: "og:title", content: "登录 · 我的日语词库" },
      { property: "og:description", content: "邮箱登录，云端保存词库。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const { session } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (session) void navigate(window.location.hash === "#shared" ? {to:"/words",hash:"shared",replace:true} : { to: "/settings", replace: true }); }, [session, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg("");
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("登录成功");
      } else if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (!data.session) setMsg("注册成功！请打开邮箱点击确认链接，然后回来登录。");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMsg("重置密码邮件已发送，请查收。");
      }
    } catch (x) {
      const m = x instanceof Error ? x.message : "";
      toast.error(/Invalid login/i.test(m) ? "邮箱或密码错误" : /not confirmed/i.test(m) ? "邮箱尚未确认，请先点击邮件中的链接" : m || "操作失败");
    } finally { setBusy(false); }
  }

  return (
    <div>
      <PageHeader title={mode === "in" ? "登录" : mode === "up" ? "注册账号" : "找回密码"} sub="登录后可以浏览共享词库。个人学习记录独立保存，普通账号添加的词仅自己可见。" />
      <form onSubmit={submit} className="paper space-y-4 rounded-3xl p-5">
        <div className="space-y-1.5">
          <Label htmlFor="email">邮箱</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 text-base" />
        </div>
        {mode !== "forgot" && (
          <div className="space-y-1.5">
            <Label htmlFor="password">密码</Label>
            <Input id="password" type="password" minLength={6} required autoComplete={mode === "up" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 text-base" />
          </div>
        )}
        {msg && <p className="rounded-xl bg-primary-soft p-3 text-sm text-accent-foreground">{msg}</p>}
        <Button type="submit" size="touch" className="w-full" disabled={busy}>
          {busy ? "请稍候…" : mode === "in" ? "登录" : mode === "up" ? "注册" : "发送重置邮件"}
        </Button>
        <div className="flex justify-between text-sm">
          <Button type="button" variant="link" onClick={() => setMode(mode === "up" ? "in" : "up")}>{mode === "up" ? "已有账号？登录" : "没有账号？注册"}</Button>
          {mode !== "forgot" && <Button type="button" variant="link" onClick={() => setMode("forgot")}>忘记密码</Button>}
        </div>
      </form>
    </div>
  );
}
