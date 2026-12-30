import { prepareArt } from "./cardArt";
import { supabase } from "@/integrations/supabase/client";
import { cardKey, type Card, type CardInput, type ImportedCard, type ReviewEvent } from "./cards";
import { SEED_CARDS } from "./seed";
import { review } from "./srs";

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
const LS_HISTORY_KEY = "jpnote.review-events.v1";
function readLocalReviewEvents(): ReviewEvent[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(LS_HISTORY_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed as ReviewEvent[] : [];
  } catch { return []; }
}
function writeLocalReviewEvents(events: ReviewEvent[]) {
  localStorage.setItem(LS_HISTORY_KEY, JSON.stringify(events));
}
function preserveLocalReview(card: Card) {
  if (!card.last_reviewed_at || !card.last_result) return;
  const events = readLocalReviewEvents();
  if (events.some((event) => event.card_id === card.id && event.reviewed_at === card.last_reviewed_at)) return;
  writeLocalReviewEvents([...events, {
    id: crypto.randomUUID(), card_id: card.id, result: card.last_result, reviewed_at: card.last_reviewed_at,
  }]);
}
export function localCards(): Card[] { return typeof window === "undefined" ? [] : readLocal(); }

export interface Repo {
  catalog?: (page:number)=>Promise<{items: CardInput[];more:boolean;owner:boolean}>;
  list(): Promise<Card[]>;
  listReviewEvents(): Promise<ReviewEvent[]>;
  add(input: CardInput): Promise<void>;
  update(id: string, patch: Partial<Card>, expected?: string): Promise<void>;
  saveReview(card: Card, result: NonNullable<Card["last_result"]>): Promise<Card>;
  remove(id: string): Promise<void>;
  bulkAdd(items: ImportedCard[]): Promise<{ added: number; skipped: number }>;
}

export const localRepo: Repo = {
  async list() { return readLocal(); },
  async listReviewEvents() { return readLocalReviewEvents(); },
  async add(input) { writeLocal([newCard(input), ...readLocal()]); },
  async update(id, patch, expected) {
    const cards = readLocal();
    if (expected !== undefined && !cards.some(c => c.id === id && c.updated_at === expected)) throw new Error("词卡已更改");
    writeLocal(cards.map((c) => (c.id === id ? { ...c, ...patch, updated_at: new Date().toISOString() } : c)));
  },
  async saveReview(card, result) {
    const cards = readLocal();
    const current = cards.find(({ id }) => id === card.id);
    if (!current) throw new Error("这张词卡已找不到，请返回复习首页");

    const now = new Date();
    preserveLocalReview(current);
    const saved = { ...review(current, result, now), updated_at: now.toISOString() };
    writeLocal(cards.map((entry) => entry.id === saved.id ? saved : entry));
    writeLocalReviewEvents([...readLocalReviewEvents(), {
      id: crypto.randomUUID(), card_id: current.id, result, reviewed_at: now.toISOString(),
    }]);
    return saved;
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
const REVIEW_COLS = "id,card_id,result,reviewed_at";
const MAX_REVIEW_SAVE_ATTEMPTS = 3;

export function cloudRepo(userId: string): Repo {
  return {
    async catalog(page) {
      const {fetchCatalog} = await import("./catalog.functions");
      return fetchCatalog({data:{page}});
    },
    async list() {
      const all: Card[] = [];
      const art: Promise<void>[] = [];
      for (let from = 0; ; from += 1000) {
        // Imports share a timestamp. Use a unique tiebreaker so page boundaries
        // never duplicate or skip cards from the same batch.
        const { data, error } = await supabase.from("vocab_cards").select(COLS)
          .eq("user_id", userId)
          .order("created_at", { ascending: false }).order("id", { ascending: true })
          .range(from, from + 999);
        if (error) throw error;
        all.push(...(data as Card[]));
        art.push(prepareArt(data as Card[]));
        if (data.length < 1000) break;
      }
      await Promise.all(art);
      return all;
    },
    async listReviewEvents() {
      const all: ReviewEvent[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from("vocab_review_events").select(REVIEW_COLS)
          .eq("user_id", userId).order("reviewed_at", { ascending: false }).range(from, from + 999);
        if (error) throw error;
        all.push(...(data as ReviewEvent[]));
        if (data.length < 1000) break;
      }
      return all;
    },
    async add(input) {
      const { error } = await supabase.from("vocab_cards").insert({ ...input, user_id: userId });
      if (error) throw error.code === "23505" ? new Error("这个单词已经存在") : error;
    },
    async update(id, patch, expected) {
      const { id: _i, created_at: _c, updated_at: _u, ...rest } = patch;
      const query = supabase.from("vocab_cards").update(rest).eq("id", id).eq("user_id", userId);
      if (expected !== undefined) {
        const result = await query.eq("updated_at", expected).select("id").maybeSingle();
        if (result.error || !result.data) throw new Error("未保存，请刷新后核对");
        return;
      }
      const { error } = await query;
      if (error) throw error.code === "23505" ? new Error("这个单词已经存在") : error;
    },
    async saveReview(card, result) {
      let current = card;
      for (let attempt = 0; attempt < MAX_REVIEW_SAVE_ATTEMPTS; attempt++) {
        if (attempt > 0) {
          const { data: latest, error } = await supabase.from("vocab_cards").select(COLS)
            .eq("id", card.id).eq("user_id", userId).maybeSingle();
          if (error) throw error;
          if (!latest) throw new Error("这张词卡已找不到，请返回复习首页");
          current = latest as Card;
        }

        const { stage, due_at, correct_count, wrong_count, last_result, last_reviewed_at } = review(current, result);
        // A concurrent save changes updated_at. Reload the row and apply this answer to the new state.
        const { data: saved, error } = await supabase.from("vocab_cards")
          .update({ stage, due_at, correct_count, wrong_count, last_result, last_reviewed_at })
          .eq("id", card.id).eq("user_id", userId).eq("updated_at", current.updated_at)
          .select(COLS).maybeSingle();
        if (error) throw error;
        if (saved) return saved as Card;
      }

      throw new Error("这张词卡刚在其他设备上更新，请再试一次");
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
