import { describe, expect, it } from "vitest";
import { publishable } from "./catalog";
import { splitPicture, spoken } from "./cards";
const card = {
  word: "花",
  reading: "はな",
  meaning: "花朵【Preply 2025-05-01 原文】私人笔记",
  example: "花は白い。\n【假名】はなはしろい。",
  example_zh: "花是白色的。\n【每周 学习语境】私聊\n【辅助1】h:hw 3000 课堂原文",
  id: "hidden",
  user_id: "hidden",
  stage: 5,
  last_result: "again",
  wrong_count: 11,
};
describe("shared vocabulary projection", () => {
  it("never sends a record, raw caption or review history", () => {
    const out = publishable(card, 5000)!;
    expect(out).toEqual({
      word: "花",
      reading: "はな",
      meaning: "花朵",
      example: card.example,
      example_zh: "花是白色的。\n【辅助1】h:hw 3000 助记图",
    });
    expect(spoken(out, "はなはしろい。", "example")).toBe("ハなワしろい。");
    expect(splitPicture(out.example_zh).picture?.[1]).toBe(3000);
    expect(card.meaning).toContain("私人笔记");
  });
  it("uses the anonymous asset rather than a legacy caption", () => {
    const input = { ...card, example_zh: "花。\n【配图1】2 私人备注" };
    expect(publishable(input, 4000)?.example_zh).toBe("花。\n【辅助1】: 4000 助记图");
    expect(publishable(input)?.example_zh).toBe("花。\n【配图1】2 助记图");
  });
  it("skips private cards and blocks source labels in all displayed fields", () => {
    for (const field of ["word", "reading", "meaning", "example", "example_zh"] as const) {
      expect(publishable({ ...card, [field]: card[field] + "【私密】" })).toBeNull();
      for (const note of [
        "【Preply 老师】隐私",
        "Ｐｒｅｐｌｙ 隐私",
        "Chika 隐私",
        "上课日期：隐私",
        "\n备注：隐私",
        "【每周 原文】隐私",
      ]) {
        expect(JSON.stringify(publishable({ ...card, [field]: note }))).not.toContain("隐私");
      }
    }
  });
  it("accepts no extra notes or links disguised as phonetics", () => {
    expect(publishable({ ...card, example: "花。\n【假名】https://example.com" })?.example).toBe(
      "花。",
    );
  });
});
