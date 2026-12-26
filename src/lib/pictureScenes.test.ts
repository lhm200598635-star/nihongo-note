import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { splitPicture } from "./cards";
import { pictureScenes, pictureSrc } from "./pictureScenes";

describe("illustrations", () => {
  it("keeps every v1 number, its ordering and repeated cues", () => {
    for (let id = 0; id <= 562; id++) {
      const { picture } = splitPicture(`【配图1】${id},0,${id} 组合`);
      expect(picture).toBeDefined();
      expect(pictureScenes("テスト", picture!)).toEqual([id, 0, id]);
    }
  });

  it("uses exact local word matches, including half-width katakana", () => {
    const cues = ["联想", 161, 283] as const;
    expect(pictureScenes(" ガンダム ", cues)).toEqual([563]);
    expect(pictureScenes("ｶﾞﾝﾀﾞﾑ", cues)).toEqual([563]);
    expect(pictureScenes("ランタン", cues)).toEqual([564]);
    expect(pictureScenes("ブックカバー", cues)).toEqual([565]);
    expect(pictureScenes("ガンダム以外", cues)).toEqual([161, 283]);
    expect(cues).toEqual(["联想", 161, 283]);
    expect(splitPicture("【配图1】563 保留原文").picture).toBeUndefined();
  });

  it("keeps each wide illustration reachable by its expected headword", () => {
    const words = [
      "ガンダム",
      "ランタン",
      "ブックカバー",
      "カメラ",
      "ギター",
      "ピアノ",
      "ヘッドホン",
      "タクシー",
      "スーツケース",
      "ノートパソコン",
      "コーヒー",
      "ハンバーガー",
      "ショートケーキ",
    ];
    words.forEach((word, index) => expect(pictureScenes(word, ["提示", 0])).toEqual([563 + index]));
  });

  it("ships a distinct local WebP for each original cue and wide scene", () => {
    const dir = resolve("public/mnemonic-v2");
    const expected = Array.from({ length: 1344 }, (_, id) => String(id).padStart(3, "0") + ".webp");
    expect(
      readdirSync(dir)
        .filter((file) => file.endsWith(".webp"))
        .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10)),
    ).toEqual(expected);
    const hashes = new Set<string>();
    expected.forEach((file, id) => {
      expect(pictureSrc(id)).toBe(`/mnemonic-v2/${file}`);
      const data = readFileSync(resolve(dir, file));
      expect(data.toString("ascii", 0, 4)).toBe("RIFF");
      expect(data.toString("ascii", 8, 12)).toBe("WEBP");
      expect(data.readUInt32LE(4)).toBe(data.length - 8);
      hashes.add(createHash("sha256").update(data).digest("hex"));
    });
    expect(hashes.size).toBe(expected.length);
  });
});
