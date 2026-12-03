import { supabase } from "@/integrations/supabase/client";
import { cardKey, type Card, type CardInput, type ImportedCard } from "./cards";
import { SEED_CARDS } from "./seed";

const LS_KEY = "jpnote.cards.v1";

function newCard(input: ImportedCard, nowIso = new Date().toISOString()): Card {
  return {
    id: crypto.randomUUID(),
    stage: 0, due_at: nowIso, correct_count: 0, wrong_count: 0, last_result: null, last_reviewed_at: null,
    created_at: nowIso, updated_at: nowIso,
    ...input,
  };
}

// ---------- local (this device only) ----------
function readLocal(): Card[] {
  const raw = localStorage.getItem(LS_KEY);
  if (raw === null) {
    const seeded = SEED_CARDS.map((c) => newCard(c));
    localStorage.setItem(LS_KEY, JSON.stringify(seeded));
    return seeded;
  }
  try { return JSON.parse(raw) as Card[]; } catch { return []; }
}
function writeLocal(cards: Card[]) { localStorage.setItem(LS_KEY, JSON.stringify(cards)); }
export function localCards(): Card[] { return typeof window === "undefined" ? [] : readLocal(); }

export interface Repo {
  list(): Promise<Card[]>;
  add(input: CardInput): Promise<void>;
  update(id: string, patch: Partial<Card>): Promise<void>;
  remove(id: string): Promise<void>;
  bulkAdd(items: ImportedCard[]): Promise<{ added: number; skipped: number }>;
}

export const localRepo: Repo = {
  async list() { return readLocal(); },
  async add(input) { writeLocal([newCard(input), ...readLocal()]); },
  async update(id, patch) {
    writeLocal(readLocal().map((c) => (c.id === id ? { ...c, ...patch, updated_at: new Date().toISOString() } : c)));
  },
  async remove(id) { writeLocal(readLocal().filter((c) => c.id !== id)); },
  async bulkAdd(items) {
    const cards = readLocal();
    const keys = new Set(cards.map(cardKey));
    const fresh = items.filter((i) => !keys.has(cardKey(i)) && keys.add(cardKey(i)));
    writeLocal([...fresh.map((i) => newCard(i)), ...cards]);
    return { added: fresh.length, skipped: items.length - fresh.length };
  },
};

// ---------- cloud (per-user, protected by row-level security) ----------
const COLS = "id,word,reading,meaning,example,example_zh,stage,due_at,correct_count,wrong_count,last_result,last_reviewed_at,created_at,updated_at";

export function cloudRepo(userId: string): Repo {
  return {
    async list() {
      const all: Card[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from("vocab_cards").select(COLS)
          .order("created_at", { ascending: false }).range(from, from + 999);
        if (error) throw error;
        all.push(...(data as Card[]));
        if (data.length < 1000) break;
      }
      return all;
    },
    async add(input) {
      const { error } = await supabase.from("vocab_cards").insert({ ...input, user_id: userId });
      if (error) throw error.code === "23505" ? new Error("这个单词已经存在") : error;
    },
    async update(id, patch) {
      const { id: _i, created_at: _c, updated_at: _u, ...rest } = patch;
      const { error } = await supabase.from("vocab_cards").update(rest).eq("id", id);
      if (error) throw error.code === "23505" ? new Error("这个单词已经存在") : error;
    },
    async remove(id) {
      const { error } = await supabase.from("vocab_cards").delete().eq("id", id);
      if (error) throw error;
    },
    async bulkAdd(items) {
      let added = 0;
      for (let i = 0; i < items.length; i += 500) {
        const chunk = items.slice(i, i + 500).map((c) => ({ ...c, user_id: userId }));
        const { data, error } = await supabase.from("vocab_cards")
          .upsert(chunk, { onConflict: "user_id,word,reading", ignoreDuplicates: true }).select("id");
        if (error) throw error;
        added += data.length;
      }
      return { added, skipped: items.length - added };
    },
  };
}
