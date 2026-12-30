import { splitPicture, splitExampleReading, type CardInput } from "./cards";

// Project a new object. Private notes, captions, recording times and identifiers
// must never cross the server boundary, including in error messages.
const privateText =
  /preply|プレプリー?|chika|ちか先生|チカ先生|奇卡老师|课堂原文|上课日期|课堂记录|学习语境|聊天记录|课上原文|原文|课上笔记|上课时间[:：]|授课记录|课后笔记|课程日期|授業日|课堂笔记|网课记录|授業の記録|レッスン日時|(?:老师|先生)(?:说|曰|[：:])|(?:https?:|www\.|@)|\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}|\d{8}-[\da-f-]{20,}|[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/iu;
const folded = (s: string) => s.normalize("NFKC").replace(/[\s\p{Cf}]/gu, "");
function line(text: string) {
  const first =
    text
      .replace(/；根据原文上下文判断/g, "")
      .replace(/；原文「[^\r\n]*/u, "")
      .replace(/仅供理解原文/g, "仅供理解")
      .split(
        /[\r\n\u2028\u2029【]|[［\[](?=preply|原文|备注|来源|课堂|每周)|(?:来源|备注|课堂|网课|课程|上课|老师|授课日期|原文|学习语境)[：:]/iu,
        1,
      )[0]
      ?.trim() ?? "";
  return privateText.test(folded(first)) || first.includes("】") ? "" : first;
}

export function publishable(input: CardInput, art?: number): CardInput | null {
  if (Object.values(input).some((x) => typeof x === "string" && /【(?:私密|不共享)】/.test(x)))
    return null;
  const word = line(input.word);
  const reading = line(input.reading);
  if (!word || word !== input.word.trim() || reading !== input.reading.trim()) return null;
  const meaning = line(input.meaning);
  const jp = splitExampleReading(input.example);
  const example = line(jp.text);
  const kana = jp.reading.trim();
  const safeKana =
    example &&
    /^[ぁ-ゖァ-ヺー・々、。！？「」『』（）…\s.,!?0-9]+$/u.test(kana) &&
    !privateText.test(folded(kana))
      ? kana
      : "";
  const source = splitPicture(input.example_zh);
  const translation = example ? line(source.text) : "";
  const hints = /【辅助1】([hw]*):([hw]*)/.exec(source.note);
  const codes = (hints?.[1] ?? "") + ":" + (safeKana ? (hints?.[2] ?? "") : "");
  const old = source.picture?.slice(1) as number[] | undefined;
  const ids = old?.[0] && old[0] >= 2048 ? old : art ? [art] : old;
  const note: string[] = [];
  if (ids?.length && ids[0]! < 2048) note.push("【配图1】" + ids.join(",") + " 助记图");
  if (ids?.length && ids[0]! >= 2048)
    note.push("【辅助1】" + codes + " " + ids.join(",") + " 助记图");
  else if (codes !== ":") note.push("【辅助1】" + codes);
  return {
    word,
    reading,
    meaning,
    example: example + (safeKana ? "\n【假名】" + safeKana : ""),
    example_zh: [translation, ...note].filter(Boolean).join("\n"),
  };
}
