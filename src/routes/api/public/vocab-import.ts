import { createFileRoute } from "@tanstack/react-router";
import { parseImport } from "@/lib/cards";

const MAX_BODY = 512 * 1024;
const MAX_CARDS = 1000;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const Route = createFileRoute("/api/public/vocab-import")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        const key = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
        if (!/^jpn_[0-9a-f]{64}$/.test(key)) return json({ error: "unauthorized" }, 401);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: row } = await supabaseAdmin.from("api_keys").select("id,user_id").eq("key_hash", await sha256Hex(key)).maybeSingle();
        if (!row) return json({ error: "unauthorized" }, 401);

        const text = await request.text();
        if (text.length > MAX_BODY) return json({ error: "body too large" }, 413);
        let items;
        try { items = parseImport(text); } catch { return json({ error: "invalid body: send JSON {cards:[...]} or word|reading|meaning|example|example_zh lines" }, 400); }
        if (items.length === 0) return json({ error: "no cards" }, 400);
        if (items.length > MAX_CARDS) return json({ error: `max ${MAX_CARDS} cards per request` }, 400);

        // Imported cards always start as new cards; only content fields are accepted.
        const rows = items.map((c) => ({ word: c.word, reading: c.reading, meaning: c.meaning, example: c.example, example_zh: c.example_zh, user_id: row.user_id }));
        const { data, error } = await supabaseAdmin.from("vocab_cards")
          .upsert(rows, { onConflict: "user_id,word,reading", ignoreDuplicates: true }).select("id");
        if (error) return json({ error: "import failed" }, 500);
        await supabaseAdmin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", row.id);
        return json({ received: items.length, added: data.length, skipped: items.length - data.length });
      },
    },
  },
});
