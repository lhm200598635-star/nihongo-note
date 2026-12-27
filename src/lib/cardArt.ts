import type { Card, Picture } from "./cards";

type Identity = Pick<Card, "word"> & Partial<Pick<Card, "id">>;
const cache = new Map<string, { word: string; picture: Picture | undefined }>();
let available: Promise<Set<number>> | undefined;

// Only anonymous asset numbers are public. A renamed card no longer matches its old illustration.
export async function artNumber(id: string, word: string) {
  const bytes = new TextEncoder().encode("scene-v3|" + id + "|" + word);
  const view = new DataView(await crypto.subtle.digest("SHA-256", bytes));
  return view.getUint32(0) * 65536 + view.getUint16(4);
}

export function cardArt(card: Identity) {
  const match = card.id ? cache.get(card.id) : undefined;
  return match?.word === card.word ? match.picture : undefined;
}

export async function prepareArt(cards: readonly Card[]) {
  if (!cards.length || !globalThis.crypto?.subtle || typeof window === "undefined") return;
  try {
    available ??= fetch(
      "/illustrations-v3.local/keys.json",
      typeof AbortSignal.timeout === "function" ? { signal: AbortSignal.timeout(6000) } : {},
    ).then(async (r) => {
      if (!r.ok) throw Error("Illustrations unavailable");
      return new Set<number>(await r.json());
    });
    const keys = await available;
    const pending = cards.filter((c) => cache.get(c.id)?.word !== c.word);
    for (let i = 0; i < pending.length; i += 128) {
      await Promise.all(
        pending.slice(i, i + 128).map(async ({ id, word }) => {
          const key = await artNumber(id, word);
          cache.set(id, { word, picture: keys.has(key) ? ["", key] : undefined });
        }),
      );
    }
  } catch {
    // A network error must never prevent review or hide legacy pictures.
    available = undefined;
  }
}
