import { it, describe, expect, vi } from "vitest";
import { SEED_CARDS } from "./seed";
import { comparisonsFor } from "./comparisons";
import { meaningPicture } from "./meaningPictures";
import { displayMeaning, englishFor, loadExtendedDictionary, questionMeaning } from "./english";
import { normalizeWord, wordSense } from "./lexeme";
import { splitPicture } from "./cards";
import allArt from "./data/picture-meanings.tsv?raw";
import pairs from "./data/contrasts.tsv?raw";
import core from "./data/loanwords.tsv?raw";
import extended from "./data/loanwords-extra.tsv?raw";

const term = (word: string, meaning = "", reading = "") => ({ word, meaning, reading });

describe("local meaning-based pictures", () => {
  it("gives each of the public starter cards its own scene and a useful comparison without changing it", () => {
    const original = structuredClone(SEED_CARDS);
    expect(SEED_CARDS).toHaveLength(30);
    SEED_CARDS.forEach((card, n) => {
      expect(meaningPicture(card)?.[1], card.word).toBe(n + 576);
      expect(comparisonsFor(card).length, card.word).toBeGreaterThan(0);
    });
    expect(SEED_CARDS).toEqual(original);
    expect(splitPicture("【配图1】610 不是旧格式编号").picture).toBeUndefined();
  });

  it.each([
    ["花火大会", "烟花大会", "はなびたいかい", 606],
    ["一日中", "一整天", "いちにちじゅう", 607],
    ["一日", "每月一号", "ついたち", 608],
    ["一日", "一天", "いちにち", 607],
    ["一日", "", "", undefined],
    ["空く", "人变少、变得不拥挤", "すく", 609],
    ["空く", "座位空出来", "あく", 611],
    ["空く", "肚子饿", "すく", 636],
    ["空く", "有空闲时间", "あく", undefined],
    ["慣れない", "不习惯、不熟悉", "なれない", 610],
    ["慣れる", "习惯", "なれる", 613],
    ["折り返す", "回电话", "おりかえす", 595],
    ["折り返す", "原路返回", "おりかえす", 182],
    ["辛い", "辣的", "からい", 333],
    ["辛い", "难熬", "つらい", 493],
    ["遅い", "时间晚", "おそい", 631],
    ["遅い", "速度慢", "おそい", 633],
    ["ｺﾝｾﾝﾄ", "插座", "", 554],
    ["ガンダム", "高达", "", 563],
    ["お茶", "茶", "", 624],
    ["未登録", "名词：自行车（口语）", "", 286],
    ["未登録", "别的词【Preply 对话】自行车", "", undefined],
    ["未登録", "不习惯坐电车", "", undefined],
    ["未登録", "苹果、猕猴桃、电脑", "", undefined],
    ["未登録", "火车站台", "", 745],
    ["未登録", "火车站台边的行人", "", undefined],
    ["フルート", "长笛", "", 722],
    ["リコーダー", "竖笛", "", 475],
    ["コンパス", "绘图圆规", "", 533],
    ["コンパス", "指南针", "", 723],
    ["キーボード", "电子琴", "", 140],
    ["キーボード", "电脑键盘", "", 757],
    ["コード", "和弦", "", 742],
    ["コード", "代码", "", undefined],
    ["アイス", "冰块", "", 165],
    ["アイス", "冰淇淋", "", 345],
    ["アイス", "冰 (ice)", "", 165],
    ["ダイヤ", "钻石", "", 233],
    ["ダイヤ", "列车运行时刻表", "", undefined],
    ["ボール", "球", "", 128],
    ["ボール", "搅拌盆", "", 53],
    ["アップル", "苹果公司", "", undefined],
    ["アップル", "苹果", "", 202],
    ["バレー", "排球", "", 221],
    ["バレー", "山谷", "", undefined],
    ["リハーサルをする", "进行彩排", "", 601],
  ])("matches %s / %s without partial-word guessing", (word, meaning, reading, id) => {
    expect(meaningPicture(term(word, meaning, reading))?.[1]).toBe(id);
  });

  it("covers every image with unique normalized headwords and definitions", () => {
    const rows = allArt.trim().split("\n");
    expect(rows).toHaveLength(792);
    const jp: string[] = [];
    const zh: string[] = [];
    rows.forEach((row, n) => {
      const [id, words, glosses] = row.split("\t");
      if (Number(id) !== n || !words || !glosses) throw Error("Invalid picture row " + n);
      jp.push(...words.split(",").map(normalizeWord));
      zh.push(...glosses.split(",").map(normalizeWord));
    });
    expect(new Set(jp).size).toBe(jp.length);
    expect(new Set(zh).size).toBe(zh.length);
  });
});

describe("contextual Japanese contrasts", () => {
  it("keeps both directions and distinguishes related words from opposites", () => {
    expect(comparisonsFor(term("慣れない")).map(({ kind, word }) => [kind, word])).toEqual([
      ["近义", "不慣れな"],
      ["反义", "慣れる"],
    ]);
    expect(comparisonsFor(term("荷下ろし"))).toContainEqual(
      expect.objectContaining({ kind: "反义", word: "積み込み" }),
    );
    expect(comparisonsFor(term("積み込み"))).toContainEqual(
      expect.objectContaining({ kind: "反义", word: "荷下ろし" }),
    );
    expect(comparisonsFor(term("リハーサル"))).toContainEqual(
      expect.objectContaining({ kind: "辨析", word: "本番" }),
    );
    expect(comparisonsFor(term("一日", "", "ついたち"))[0]?.reading).toBe("いちにち");
    expect(comparisonsFor(term("空く", "肚子饿", "すく")).some(({ word }) => word === "混む")).toBe(
      false,
    );
    expect(comparisonsFor(term("ガンダム"))).toEqual([]);
    expect(wordSense(term("テストA"))).toBe("テストA");
  });

  it("defines distinct, complete, bidirectional pairs", () => {
    const ids = new Set<string>();
    for (const row of pairs.trim().split("\n")) {
      const fields = row.split("\t");
      if (
        fields.length !== 8 ||
        fields.some((x) => !x.trim()) ||
        !["近义", "反义", "辨析"].includes(fields[0]!)
      )
        throw Error(row);
      const ends = [fields[1]!.split(",")[0]!, fields[4]!.split(",")[0]!].sort();
      const key = ends.join("|");
      if (ends[0] === ends[1] || ids.has(key)) throw Error(key);
      ids.add(key);
    }
    expect(ids.size).toBeGreaterThanOrEqual(200);
  });
});

describe("loanword pronunciation", () => {
  it.each([
    ["リハーサル", "彩排 (rehearsal)", "rehearsal", "rɪˈhɝsəl"],
    ["ｶｼﾞｭｱﾙ", "休闲", "casual", "ˈkæʒuəl"],
    ["コンセント", "插座", "power outlet", "ˈpaʊɚ ˌaʊtlɛt"],
    ["バイト", "打工", "part-time job", "ˌpɑrt ˈtaɪm dʒɑb"],
    ["バイト", "字节", "byte", "baɪt"],
    ["バス", "公共汽车", "bus", "bʌs"],
    ["バス", "浴缸", "bath", "bæθ"],
    ["ベース", "贝斯", "bass guitar", "beɪs ɡɪˈtɑr"],
    ["ベース", "基础", "base", "beɪs"],
    ["コート", "外套", "coat", "koʊt"],
    ["コート", "网球场", "court", "kɔrt"],
    ["ライト", "照明灯", "light", "laɪt"],
    ["ライト", "右边", "right", "raɪt"],
    ["アイス", "冰 (ice)", "ice", "aɪs"],
    ["カート", "手推车", "cart", "kɑrt"],
    ["コーヒー", "咖啡", "coffee", "ˈkɔfi"],
    ["コード", "和弦", "chord", "kɔrd"],
    ["コード", "电线", "cord", "kɔrd"],
    ["コード", "代码", "code", "koʊd"],
    ["コンパス", "指南针", "compass", "ˈkʌmpəs"],
    ["コンパス", "圆规", "drawing compass", "ˈdrɔɪŋ ˌkʌmpəs"],
    ["フルート", "长笛", "flute", "flut"],
    ["リコーダー", "竖笛", "recorder", "rɪˈkɔrdɚ"],
    ["リハーサルをする", "进行彩排", "rehearse", "rɪˈhɝs"],
    ["チェックインする", "办理入住", "check in", "ˌtʃɛk ˈɪn"],
    ["リラックスする", "放松", "relax", "rɪˈlæks"],
    ["ダイヤ", "列车时刻表", "timetable", "ˈtaɪmˌteɪbəl"],
    ["ダイヤ", "钻石", "diamond", "ˈdaɪmənd"],
    ["ソフト", "软件", "software", "ˈsɔftˌwɛr"],
    ["ソフト", "柔软", "soft", "sɔft"],
    ["ソース", "酱汁", "sauce", "sɔs"],
    ["ソース", "消息来源", "source", "sɔrs"],
    ["ボール", "球", "ball", "bɔl"],
    ["ボール", "搅拌盆", "bowl", "boʊl"],
    ["キー", "钥匙", "key", "ki"],
    ["バー", "酒吧", "bar", "bɑr"],
    ["カード", "卡片", "card", "kɑrd"],
    ["エンジニア", "工程师", "engineer", "ˌɛndʒəˈnɪr"],
  ])("selects an English equivalent for %s / %s", (word, zh, text, ipa) => {
    expect(englishFor(term(word, zh))).toEqual({ text, ipa });
  });

  it("does not read arbitrary notes, names, abbreviations or conflicting text", () => {
    for (const card of [
      term("ガンダム", "高达 (Gundam)"),
      term("私の言葉", "词 (test)"),
      term("テストA", "测试"),
      term("ベース", "【Preply】贝斯"),
      term("バス", ""),
      term("カメラ", "相机（private notes）"),
      term("アイス", "【Preply】 (ice)"),
    ])
      expect(englishFor(card)).toBeUndefined();
    const en = englishFor(term("リハーサル"));
    expect(displayMeaning("彩排（Rehearsal）", en)).toBe("彩排");
    expect(displayMeaning("彩排（上台前）", en)).toBe("彩排（上台前）");
    expect(questionMeaning("アクアリウム", "水族馆（aquarium）")).toBe("水族馆");
    expect(questionMeaning("アクアリウム", "(aquarium)")).toBe("(aquarium)");
    expect(questionMeaning("アクアリウム", "水族馆（观赏用）")).toBe("水族馆（观赏用）");
  });

  it("loads a less common term locally and validates every dictionary row", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch");
    try {
      fetcher.mockRejectedValueOnce(new Error("offline"));
      expect(await loadExtendedDictionary()).toBeUndefined();
      expect(englishFor(term("リハーサル"))?.text).toBe("rehearsal");
      fetcher.mockResolvedValueOnce(new Response(extended));
      const [extra] = await Promise.all([loadExtendedDictionary(), loadExtendedDictionary()]);
      expect(fetcher).toHaveBeenCalledTimes(2);
      expect(englishFor(term("アクアリウム", "水族馆"), extra)?.text).toBe("aquarium");
      expect(englishFor(term("カメラァ", "相机 (camera)"), extra)?.text).toBe("camera");
    } finally {
      fetcher.mockRestore();
    }
    const seen = new Set<string>();
    for (const row of [core, extended].flatMap((data) => data.trim().split("\n"))) {
      const [jp, en, ipa, ...rest] = row.split("\t");
      if (
        !jp ||
        !en ||
        !ipa ||
        rest.length ||
        !/^[a-zA-Zé -]+$/u.test(en) ||
        /[0-9<>:/]/u.test(ipa) ||
        /ˈ\S*ˈ/u.test(ipa)
      )
        throw Error(row);
      const key = jp.startsWith("?") ? jp + ":" + en : jp;
      if (seen.has(key)) throw Error("Duplicate pronunciation " + key);
      seen.add(key);
    }
    expect(seen.size).toBeGreaterThan(20000);
  });
});
