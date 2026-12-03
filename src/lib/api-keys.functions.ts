import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Creates a personal import key. The plaintext is returned once; only its hash is stored. */
export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ label: z.string().trim().max(60).default("") }).parse(i))
  .handler(async ({ data, context }) => {
    const { count } = await context.supabase.from("api_keys").select("id", { count: "exact", head: true });
    if ((count ?? 0) >= 5) throw new Error("最多 5 个密钥，请先删除旧密钥");
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const key = "jpn_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("api_keys").insert({
      user_id: context.userId, key_hash: await sha256Hex(key), prefix: key.slice(0, 10), label: data.label,
    });
    if (error) throw new Error("创建失败");
    return { key };
  });
