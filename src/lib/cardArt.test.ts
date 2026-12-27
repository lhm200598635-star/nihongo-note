import { webcrypto } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { artNumber, cardArt, prepareArt } from "./cardArt";
import { pictureFor } from "./meaningPictures";
import { pictureScenes, pictureSrc } from "./pictureScenes";
import type { Card } from "./cards";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("matches only the exact card and headword without sending either to the server", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const key = 37943551040592;
  const a = {
    id: "demo-card",
    word: "テスト",
    reading: "",
    meaning: "",
    example_zh: "【配图1】12 旧图",
  } as Card;
  const b = { ...a, id: "other-card" };
  const fetchIndex = vi.fn(async () => ({ ok: true, json: async () => [key] }));
  vi.stubGlobal("fetch", fetchIndex);
  expect(await artNumber(a.id, a.word)).toBe(key);
  await prepareArt([a, b]);
  expect(fetchIndex.mock.calls).toHaveLength(1);
  expect(fetchIndex).toHaveBeenCalledWith("/illustrations-v3.local/keys.json", expect.anything());
  expect(pictureFor(a)).toEqual(["", key]);
  expect(pictureFor(b)).toEqual(["旧图", 12]);
  expect(cardArt({ ...a, word: "変更" })).toBeUndefined();
  expect(pictureScenes("カメラ", pictureFor(a)!)).toEqual([key]);
  expect(pictureSrc(key)).toBe("/illustrations-v3.local/37943551040592.webp");
});

it("retains the existing cues when the index cannot load", async () => {
  vi.resetModules();
  const isolated = await import("./cardArt");
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
  const card = { id: "offline", word: "テスト", example_zh: "【配图1】10 备用" } as Card;
  await isolated.prepareArt([card]);
  expect(isolated.cardArt(card)).toBeUndefined();
  expect(pictureFor(card)).toEqual(["备用", 10]);
});
