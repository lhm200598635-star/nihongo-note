import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { artNumber } from "./cardArt";
import { publishable } from "./catalog";
import type { CardInput } from "./cards";

declare const __ILLUSTRATION_KEYS__: number[];
const assets = new Set<number>(
  typeof __ILLUSTRATION_KEYS__ === "undefined" ? [] : __ILLUSTRATION_KEYS__,
);
const bucket = "nihongo-catalog-config";
const marker = "publisher.txt";
const fingerprint = "093ddbcb4aaaf7701a7af61a8bcbad69333982ec483ddc1b5e95e262c2d01b3a";
const unavailable = () => new Error("共享词库暂时不可用，请稍后刷新");

async function approved(id: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("nihongo-catalog:" + id),
  );
  return (
    Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("") ===
    fingerprint
  );
}

// Resolve one fixed publisher without listing users or embedding their UUID in public code.
// This private file is only a pointer. Validate even after reading from storage.
let verified: string | undefined;
async function publisher(viewer: string) {
  if (verified) return verified;
  const storage = supabaseAdmin.storage;
  const owner = await approved(viewer);
  if (owner) {
    const existing = await storage.getBucket(bucket);
    if (!existing.data) {
      const created = await storage.createBucket(bucket, { public: false });
      if (created.error) throw unavailable();
    } else if (existing.data.public) throw unavailable();
  }
  const config = storage.from(bucket);
  const result = await config.download(marker);
  if (result.data) {
    const id = await result.data.text();
    if (await approved(id)) return (verified = id);
    throw unavailable();
  }
  if (!owner) throw unavailable();
  const saved = await config.upload(marker, viewer, { contentType: "text/plain", upsert: false });
  if (saved.error) throw unavailable();
  return (verified = viewer);
}

export async function catalogPage(viewer: string, offset: number) {
  const owner = await publisher(viewer);
  const size = 500;
  const { data, error } = await supabaseAdmin
    .from("vocab_cards")
    .select("id,word,reading,meaning,example,example_zh")
    .eq("user_id", owner)
    .order("word")
    .order("reading")
    .order("id")
    .range(offset, offset + size - 1);
  if (error || !data) throw unavailable();
  const items: CardInput[] = [];
  for (let i = 0; i < data.length; i += 50) {
    const batch = await Promise.all(
      data.slice(i, i + 50).map(async (row) => {
        const key = await artNumber(row.id, row.word);
        return publishable(row, assets.has(key) ? key : undefined);
      }),
    );
    for (const item of batch) if (item) items.push(item);
  }
  return { items, more: data.length === size, owner: viewer === owner };
}
