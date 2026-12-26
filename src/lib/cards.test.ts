import { describe, expect, it } from "vitest";
import { parseImport, splitExampleReading } from "./cards";
import { SEED_CARDS } from "./seed";

describe("import parsing", () => {
  it("parses pipe lines into five fields", () => {
    const [c] = parseImport("撤去|てっきょ|拆除、撤场|ステージを撤去します。|拆除舞台。");
    expect(c).toMatchObject({
      word: "撤去",
      reading: "てっきょ",
      meaning: "拆除、撤场",
      example_zh: "拆除舞台。",
    });
  });
  it("parses exported JSON shape", () => {
    expect(
      parseImport(JSON.stringify({ cards: [{ word: "矛盾", reading: "むじゅん" }] })),
    ).toHaveLength(1);
  });
  it("rejects entries without a word", () => {
    expect(() => parseImport('[{"word":""}]')).toThrow();
  });
  it("ships exactly 30 seed cards", () => {
    expect(SEED_CARDS).toHaveLength(30);
    for (const card of SEED_CARDS) {
      const { text, reading } = splitExampleReading(card.example);
      expect(text).not.toContain("【假名】");
      expect(reading).toMatch(/^[ぁ-んァ-ヶー、。]+$/u);
    }
  });
});
