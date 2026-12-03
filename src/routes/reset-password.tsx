import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "重置密码 · 我的日语词库" },
      { name: "description", content: "为你的日语词库账号设置新密码。" },
      { property: "og:title", content: "重置密码 · 我的日语词库" },
      { property: "og:description", content: "设置新密码。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const [pw, setPw] = useState("");
  const navigate = useNavigate();
  return (
    <div>
      <PageHeader title="设置新密码" />
      <form className="paper space-y-4 rounded-3xl p-5" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await supabase.auth.updateUser({ password: pw });
        if (error) { toast.error("链接已失效，请重新申请重置邮件"); return; }
        toast.success("密码已更新"); void navigate({ to: "/settings" });
      }}>
        <Input type="password" minLength={6} required placeholder="新密码（至少 6 位）" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="h-12 text-base" />
        <Button type="submit" size="touch" className="w-full">保存新密码</Button>
      </form>
    </div>
  );
}
