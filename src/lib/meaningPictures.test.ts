import { describe, expect, it } from "vitest";
import { meaningPicture, pictureFor } from "./meaningPictures";
import { pictureKey } from "./pictureForms";
import { pictureScenes } from "./pictureScenes";
import rows from "./data/picture-meanings.tsv?raw";
import forms from "./data/picture-forms.tsv?raw";
import pairs from "./data/contrasts.tsv?raw";

const id = (word: string, meaning = "", reading = "") =>
  meaningPicture({ word, reading, meaning })?.[1];

describe("picture coverage", () => {
  const words = new Map<string, number>();
  for (const row of rows.trim().split("\n")) {
    const [n, terms] = row.split("\t");
    for (const key of terms!.split(",")) words.set(pictureKey(key), Number(n));
  }

  it("resolves the primary word and meaning back to the intended file for every illustration", () => {
    for (const row of rows.trim().split("\n")) {
      const [n, terms, glosses, caption] = row.split("\t");
      const word = terms!.split(",")[0]!.split(":")[0]!;
      const meaning = glosses!.split(",")[0]!;
      const pic = meaningPicture({ word, reading: "", meaning });
      expect(pic?.[1], [n, word, meaning].join(" ")).toBe(Number(n));
      if (Number(n) >= 792) {
        expect(caption?.length).toBeGreaterThan(0);
        expect(pictureScenes(word, pic!)).toEqual([Number(n)]);
      }
    }
  });

  it("recognizes both sides of every contrast from the actual displayed Japanese and gloss", () => {
    for (const line of pairs.trim().split("\n")) {
      const row = line.split("\t");
      for (const col of [1, 4]) {
        const [labels, display] = row[col]!.split("=");
        const aliases = labels!.split(",");
        const word = display ?? aliases[0]!.split(":")[0]!;
        const actual = id(word, row[col + 2], row[col + 1]);
        const candidates = aliases.map((k) => words.get(pictureKey(k)));
        expect(candidates, word).not.toContain(undefined);
        expect(candidates, word).toContain(actual);
      }
    }
  });

  it("keeps only forms tied to known dictionary entries", () => {
    const spellings = new Set<string>();
    for (const line of forms.trim().split("\n")) {
      const [word, type, other] = line.split("\t");
      expect(type).toMatch(/^(-|adj-i|v1|vs|vk|go|v5[ustmrgbnk])$/u);
      const key = pictureKey(word!);
      if (!words.has(key))
        expect(
          [...words.keys()].some((w) => w.startsWith(key + ":")),
          key,
        ).toBe(true);
      if (other === "-") continue;
      for (const variant of other!.split(",")) {
        const alias = pictureKey(variant);
        expect(words.has(alias), alias).toBe(false);
        expect(spellings.has(alias), alias).toBe(false);
        spellings.add(alias);
      }
    }
  });

  it("resolves all indexed variants and their polite suru forms to the same scene", () => {
    for (const row of forms.trim().split("\n")) {
      const [head, type, variants] = row.split("\t");
      if (!variants || variants === "-") continue;
      const expected = id(head!);
      expect(expected, head).toBeDefined();
      for (const alias of variants.split(",")) {
        expect(id(alias), alias).toBe(expected);
        if (type === "vs" && alias.endsWith("する")) {
          const polite = alias.slice(0, -2) + "しました";
          expect(id(polite), polite).toBe(expected);
        }
      }
    }
  });

  it.each([
    ["読みました", "", 696],
    ["読んでいます", "", 696],
    ["書いた", "", 697],
    ["たべました", "", 641],
    ["食べている", "", 641],
    ["食べる（たべる）", "", 641],
    ["食べる【たべる】", "", 641],
    ["食べる（动词）", "", 641],
    ["食べません", "", undefined],
    ["見ました", "", 700],
    ["行った", "", 701],
    ["来ます", "", 702],
    ["帰ってください", "", 703],
    ["走った", "", 7],
    ["練習しました", "", 680],
    ["飲んでいました", "", 642],
    ["チェックインしました", "", 1049],
    ["勉強しました", "", 922],
    ["べんきょうをしました", "", 922],
    ["テニスします", "", 1086],
    ["バスケしました", "", 89],
    ["ダウンロードをした", "", 834],
    ["アルバイトしました", "", 660],
    ["ちゅうもんをしました", "", 656],
    ["注文はしていません", "", undefined],
    ["スパゲティー", "", 206],
    ["キューアールコード", "", 907],
    ["レコーダー", "", undefined],
    ["冷たかったです", "", 625],
    ["慣れていません", "", 610],
    ["アクアリウム", "水族馆", 972],
    ["アクアリウム", "玻璃鱼缸", 863],
    ["トラック", "音轨", 1085],
    ["トラック", "田径跑道", 1071],
    ["パス", "传球", 1087],
    ["パス", "通行证", 1082],
    ["パス", "文件路径", 1081],
    ["パス", "跳过", undefined],
    ["ソース", "源码", 850],
    ["ソース", "酱汁", 855],
    ["ソース", "信息来源", 856],
    ["バス", "男低音", 1068],
    ["バス", "黑鲈鱼", 1069],
    ["空いている", "空座", 1340],
    ["空いている", "不拥挤", 1339],
    ["空いている", "今天有空", 829],
    ["はし", "筷子", 1332],
    ["はし", "桥", 985],
    ["はし", "边缘", 1333],
    ["はし", "", undefined],
    ["あめ", "糖果", 1334],
    ["かみ", "纸", 1335],
    ["かみ", "头发", 1336],
    ["かみ", "神明", 1337],
    ["かみ", "", undefined],
    ["ただいま", "现在", undefined],
    ["前", "以前", undefined],
    ["マフラー", "排气管", undefined],
    ["上手", "舞台右侧", 1003],
    ["未登録", "【Preply 原文】菜单", undefined],
    ["テスト用", "[名词] 玻璃鱼缸（家用）", 863],
    ["例文にだけ出る", "上班；下班", undefined],
    ["未登録", "我在东京吃了饭团", undefined],
    ["この本を読みました", "", undefined],
    ["Tシャツ", "短袖", 1032],
  ] as const)("matches %s / %s narrowly", (word, meaning, n) => {
    expect(id(word, meaning)).toBe(n);
  });

  it("does not let an automatic match replace a saved cue or local pack", () => {
    const card = {
      word: "メニュー",
      meaning: "菜单",
      reading: "めにゅー",
      example_zh: "翻开菜单。",
    };
    const local = new Map([[card.word, ["本机", 52] as const]]);
    const saved = { ...card, example_zh: card.example_zh + "\n【配图1】4,5 自选" };
    const before = structuredClone(saved);
    expect(pictureFor(card)?.[1]).toBe(948);
    expect(pictureFor(card, local)).toEqual(["本机", 52]);
    expect(pictureFor(saved, local)).toEqual(["自选", 4, 5]);
    expect(saved).toEqual(before);
  });
});
