import { expect, it } from "vitest";
import { preservePicture, splitPicture, spoken } from "./cards";
import { pictureFor } from "./meaningPictures";
import { pictureScenes } from "./pictureScenes";

const card = {
  word: "花",
  reading: "はな",
  meaning: "花",
  example: "花は白い。\n【假名】はなはしろい。",
  example_zh: "花是白色的。\n【配图1】1 花朵\n【辅助1】h:hw 2301,2302 白花",
};

it("separates lexical and particle readings without changing the written form", () => {
  expect(spoken(card, "はな", "word")).toBe("ハな");
  expect(spoken(card, "はなはしろい。", "example")).toBe("ハなワしろい。");
  expect(spoken(card, "はな", "example")).toBe("はな");
  expect(card.reading).toBe("はな");
});

it("renders approved panels and hides metadata in translations", () => {
  expect(splitPicture(card.example_zh).text).toBe("花是白色的。");
  expect(pictureScenes(card.word, pictureFor(card)!)).toEqual([2301, 2302]);
  expect(preservePicture("花是白色的。", card, card.word, card)).toBe(card.example_zh);
  expect(preservePicture("白花", card, card.word, { ...card, example: "新" })).toContain(
    "【辅助1】h: 2301",
  );
  expect(preservePicture("白花", card, "新", card)).toBe("白花");
  expect(splitPicture("译文\n【辅助1】:w").text).toBe("译文");
});

it("supports unannotated particles and preserves lexical ha", () => {
  const basic = { ...card, example_zh: "花是白色的。" };
  expect(spoken(basic, "はなはしろい。", "example")).toBe("ハなワしろい。");
  expect(spoken({ ...basic, word: "歯" }, "は", "word")).toBe("ハ");
  expect(spoken(basic, "はし", "word")).toBe("ハし");
  expect(spoken(basic, "こんにちは", "word")).toBe("こんにちワ");
  expect(spoken(basic, "わたしはえきへいきます。", "example")).toBe("わたしワえきエいきます。");
  expect(spoken(basic, "ほんをよみます。", "example")).toBe("ほんオよみます。");
  expect(spoken(basic, "1人で11人ぶん", "example")).toBe("ひとりで11人ぶん");
  expect(spoken(basic, "おなかがあいていた。", "example")).toBe("おなかがすいていた。");
  expect(spoken(basic, "あながひらいた。", "example")).toBe("あながあいた。");
});
