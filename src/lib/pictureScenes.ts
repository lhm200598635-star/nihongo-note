import type { Picture } from "./cards";

// A small, curated set of wide scenes for unambiguous terms. All other cards
// use their original one to three indices, now backed by individual paintings.
// Neither the card text nor its private notes are part of a request URL.
const wideScenes = new Map<string, number>([
  ["ガンダム", 563],
  ["機動戦士ガンダム", 563],
  ["ランタン", 564],
  ["ブックカバー", 565],
  ["カメラ", 566],
  ["ギター", 567],
  ["アコースティックギター", 567],
  ["ピアノ", 568],
  ["ヘッドホン", 569],
  ["ヘッドフォン", 569],
  ["タクシー", 570],
  ["スーツケース", 571],
  ["ノートパソコン", 572],
  ["ノートPC", 572],
  ["コーヒー", 573],
  ["ハンバーガー", 574],
  ["ショートケーキ", 575],
]);

export function pictureScenes(word: string, picture: Picture): number[] {
  if (picture[1] >= 2048) return picture.slice(1) as number[];
  const wide = wideScenes.get(word.normalize("NFKC").trim());
  if (wide !== undefined) return [wide];
  const [, ...indices] = picture;
  return indices;
}

export function pictureSrc(id: number) {
  if (id >= 2048) return `/illustrations-v3.local/${id}.webp`;
  return `/mnemonic-v2/${String(id).padStart(3, "0")}.webp`;
}
