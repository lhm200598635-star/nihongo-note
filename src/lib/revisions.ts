import { z } from "zod";
import type { Card } from "./cards";

const schema = z.object({
  format: z.literal("jpnote-revisions-1"),
  scope: z.string(),
  changes: z.array(z.object({
    id: z.string().uuid(),
    updated_at: z.string(),
    patch: z.object({
      word: z.string().trim().min(1).max(200),
      reading: z.string().trim().max(200),
      meaning: z.string().trim().max(500),
      example: z.string().trim().max(1000),
      example_zh: z.string().trim().max(1000),
    }).partial().strict(),
  }).strict()).min(1).max(10000),
}).strict();

export function revisions(raw: string, scope: string, cards: Card[]) {
  const data = schema.safeParse(JSON.parse(raw));
  if (!data.success) throw new Error("需要词卡校对文件，普通备份请用上方导入。");
  if (data.data.scope !== scope) throw new Error("请切换到校对文件对应的账号。");
  const byId = new Map(cards.map(c => [c.id, c]));
  const seen = new Set<string>();
  const ready = [];
  let skipped = 0;
  for (const item of data.data.changes) {
    if (seen.has(item.id)) throw new Error("校对文件中有重复项。");
    seen.add(item.id);
    const current = byId.get(item.id);
    const keys = Object.keys(item.patch) as (keyof typeof item.patch)[];
    if (!current || current.updated_at !== item.updated_at ||
      !keys.some(key => current[key] !== item.patch[key])) {
      skipped++;
      continue;
    }
    const patch: Partial<Pick<Card, keyof typeof item.patch>> = {};
    for (const key of keys) {
      const value = item.patch[key];
      if (value !== undefined) patch[key] = value;
    }
    ready.push({ ...item, patch, word: current.word });
  }
  return { ready, skipped };
}
