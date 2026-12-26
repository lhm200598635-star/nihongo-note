import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { Card } from "@/lib/cards";
import { studyContent } from "@/lib/study";
import { preservePicture, splitPicture } from "@/lib/cards";
import { PracticeCard } from "./PracticeCard";
import { PictureGallery } from "./PictureGallery";
import { parsePictures } from "@/lib/devicePictures";

const card: Card = {
  id: "1",
  word: "テストA",
  meaning: "测试一",
  reading: "てすとえー",
  example: "文例。",
  example_zh: "译文\n【配图1】29,242 提示一",
  stage: 0,
  correct_count: 0,
  wrong_count: 0,
  created_at: "",
  updated_at: "",
  last_result: null,
  last_reviewed_at: null,
  due_at: "",
};
const other: Card = {
  ...card,
  id: "2",
  word: "テストB",
  reading: "",
  meaning: "测试二",
  example_zh: "【配图1】12 提示二",
};

describe("picture mnemonics", () => {
  it("accepts only local tile references from a picture pack and keeps the card intact", () => {
    const pack = (note: string) =>
      JSON.stringify({ format: "jpnote-pictures-v1", entries: [["テスト", note]] });
    const device = parsePictures(pack("【配图1】0,562 本机配图"));
    const item = { ...card, word: "テスト", example_zh: "原文" };
    render(<PictureGallery cards={[item]} edit={vi.fn()} device={device} />);
    expect(screen.getByText("本机配图")).toBeInTheDocument();
    expect(item.example_zh).toBe("原文");
    expect(() => parsePictures(pack("【配图1】999 错误编号"))).toThrow();
    expect(() => parsePictures(pack("https://example.invalid/image"))).toThrow();
  });

  it("keeps private notes out of translations, contexts, and edited text", () => {
    const source = "译文\n【Preply 课堂原文】语境";
    const value = source + "\n【配图1】2,3,4 提示一";
    const input = { ...card, example_zh: value };
    expect(studyContent(input)).toMatchObject({
      exampleZh: "译文",
      context: "语境",
      picture: ["提示一", 2, 3, 4],
    });
    expect(splitPicture(value).text).toEqual(source);
    expect(preservePicture(source, input, card.word)).toEqual(value);
    expect(preservePicture("新译文", input, other.word)).toBe("新译文");
    expect(splitPicture("【配图1】562 提示").picture).toBeDefined();
    for (const bad of ["563", "1,2,3,4", "-1", "0,url", "abc"]) {
      const text = "【配图1】" + bad + " 保留原样";
      expect(splitPicture(text)).toEqual({ text, note: "" });
    }
  });

  it("keeps hints opt-in and resets them between cards, with no captions before flipping", () => {
    const flip = vi.fn();
    const props = { card, content: studyContent(card), flipped: false, onFlip: flip };
    const { rerender } = render(<PracticeCard {...props} mode="japanese" />);
    expect(screen.queryByRole("img")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "看图提示" }));
    const hint = screen.getByRole("img");
    expect(Array.from(hint.querySelectorAll("img"), (img) => img.getAttribute("src"))).toEqual([
      "/mnemonic-v2/029.webp",
      "/mnemonic-v2/242.webp",
    ]);
    expect(screen.queryByText(/测试一|提示一/)).toBeNull();
    expect(flip).not.toHaveBeenCalled();
    rerender(
      <PracticeCard {...props} card={other} content={studyContent(other)} mode="japanese" />,
    );
    expect(screen.queryByRole("img")).toBeNull();
    rerender(<PracticeCard {...props} mode="listening" />);
    expect(screen.queryByRole("img")).toBeNull();
    rerender(<PracticeCard {...props} mode="chinese" />);
    expect(screen.queryByRole("img")).toBeNull();
    rerender(<PracticeCard {...props} mode="listening" flipped />);
    expect(screen.getByRole("img", { name: /助记图/ })).toBeInTheDocument();
    expect(screen.getByText(/提示一/)).toBeInTheDocument();
    expect(screen.getByText(card.example)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "朗读单词：" + card.reading })).toBeInTheDocument();
  });

  it("shows a wide scene in all views and stays usable when it fails to load", () => {
    const item = { ...card, word: "ガンダム", example_zh: "【配图1】161,283 提示" };
    const flip = vi.fn();
    const props = { card: item, content: studyContent(item), onFlip: flip };
    const { rerender } = render(<PracticeCard {...props} mode="japanese" flipped={false} />);
    fireEvent.click(screen.getByRole("button", { name: "看图提示" }));
    const scene = () => screen.getByRole("img").querySelector("img")!;
    expect(scene()).toHaveAttribute("src", "/mnemonic-v2/563.webp");
    fireEvent.error(scene());
    expect(scene()).toBeNull();
    fireEvent.click(screen.getByRole("img"));
    expect(flip).toHaveBeenCalledOnce();
    rerender(<PracticeCard {...props} mode="japanese" flipped />);
    expect(scene()).toHaveAttribute("src", "/mnemonic-v2/563.webp");
    fireEvent.error(scene());
    expect(screen.getByText(item.meaning)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "翻回题面" }));
    expect(flip).toHaveBeenCalledTimes(2);
    rerender(<PictureGallery cards={[item]} edit={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "看图自测" }));
    fireEvent.click(screen.getByRole("button", { name: "大图" }));
    expect(scene()).toHaveAttribute("src", "/mnemonic-v2/563.webp");
    expect(scene()).toHaveAttribute("loading", "lazy");
    expect(screen.queryByText(item.word)).toBeNull();
    fireEvent.click(screen.getByText("点图看答案"));
    fireEvent.click(screen.getByRole("button", { name: "双列" }));
    expect(screen.getByText(item.word)).toBeInTheDocument();
  });

  it("allows independent picture quizzes and still opens the correct card for editing", () => {
    const edit = vi.fn();
    render(
      <PictureGallery
        edit={edit}
        cards={[card, other, { ...other, id: "3", word: "未登録のテスト語", example_zh: "" }]}
      />,
    );
    expect(screen.getByText("2 张图卡")).toBeInTheDocument();
    expect(screen.getAllByAltText(/助记图/).length).toBeGreaterThanOrEqual(2);
    fireEvent.click(screen.getByRole("button", { name: "看图自测" }));
    expect(screen.queryByText(card.word)).toBeNull();
    expect(screen.getAllByAltText(/猜词用的场景助记图/).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(other.word)).toBeNull();
    expect(screen.queryByRole("button", { name: /朗读/ })).toBeNull();
    const first = within(screen.getAllByRole("listitem")[0]!);
    fireEvent.click(first.getByText("点图看答案"));
    expect(first.getByText(card.word)).toBeInTheDocument();
    expect(screen.queryByText(other.word)).toBeNull();
    expect(edit).not.toHaveBeenCalled();
    fireEvent.click(first.getByRole("button", { name: "编辑：" + card.word }));
    expect(edit).toHaveBeenCalledWith(card);
  });
});
