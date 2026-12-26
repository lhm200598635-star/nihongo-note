import { describe, expect, it, vi, afterEach } from "vitest";
import { render, fireEvent, screen, within } from "@testing-library/react";
import type { Card } from "@/lib/cards";
import { SEED_CARDS } from "@/lib/seed";
import { studyContent } from "@/lib/study";
import { speakEnglish, speakJa } from "@/lib/speech";
import { PracticeCard } from "./PracticeCard";
import { PictureGallery } from "./PictureGallery";
import { WordRow } from "./WordRow";

function starter(word: string): Card {
  return {
    id: word,
    ...SEED_CARDS.find((card) => card.word === word)!,
    stage: 0,
    correct_count: 0,
    wrong_count: 0,
    due_at: "",
    created_at: "",
    updated_at: "",
    last_reviewed_at: null,
    last_result: null,
  };
}

function speechHarness() {
  const speak = vi.fn();
  const cancel = vi.fn();
  const voices = [
    { name: "Kyoko", lang: "ja-JP", localService: true },
    { name: "Bells", lang: "en-US", localService: true },
    { name: "Another", lang: "en-GB", localService: true },
    { name: "Samantha", lang: "en_US", localService: true },
  ];
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      text: string;
      constructor(t: string) {
        this.text = t;
      }
    },
  );
  vi.stubGlobal("speechSynthesis", { speak, cancel, getVoices: () => voices });
  return { speak, cancel, voices };
}

const card = starter("リハーサル");
const props = { card, content: studyContent(card), onFlip: vi.fn() };
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("answers, comparisons and voice selection", () => {
  it("preloads the answer image without rendering it on the listening prompt", () => {
    const urls: string[] = [];
    vi.stubGlobal(
      "Image",
      class {
        set src(url: string) {
          urls.push(url);
        }
      },
    );
    const { container, rerender } = render(
      <PracticeCard {...props} mode="listening" flipped={false} />,
    );
    expect(container.querySelector("img")).toBeNull();
    rerender(<PracticeCard {...props} mode="listening" flipped />);
    const img = container.querySelector("img")!;
    expect(urls).toContain(img.getAttribute("src"));
    expect(img.alt).toContain(card.word);
  });
  it.each(["japanese", "chinese", "listening"] as const)(
    "does not reveal the English answer or comparisons in %s",
    (mode) => {
      const { container } = render(<PracticeCard {...props} mode={mode} flipped={false} />);
      expect(container.textContent).not.toMatch(/rehearsal|ɝ|练习|練習|本番|词义对比|台下还没观众/);
      expect(screen.queryByRole("button", { name: /播放英语/ })).toBeNull();
      expect(screen.queryByRole("img")).toBeNull();
      if (mode === "japanese") {
        fireEvent.click(screen.getByRole("button", { name: "看图提示" }));
        expect(screen.getByRole("img").querySelector("img")).toHaveAttribute(
          "src",
          "/mnemonic-v2/601.webp",
        );
        expect(container.textContent).not.toMatch(/rehearsal|彩排|台下还没观众/);
      }
    },
  );
  it("separates Japanese sentence, English gloss and Japanese contrasts; cancels on return", () => {
    const { speak, cancel } = speechHarness();
    const { rerender } = render(<PracticeCard {...props} mode="listening" flipped={false} />);
    fireEvent.click(screen.getByRole("button", { name: "播放日语" }));
    expect(speak.mock.calls[0]?.[0]).toMatchObject({
      text: "リハーサル。ほんばんまえにリハーサルをする。",
      lang: "ja-JP",
      voice: { name: "Kyoko" },
    });
    rerender(<PracticeCard {...props} mode="listening" flipped />);
    expect(screen.getByText("ほんばんまえにリハーサルをする。")).toBeVisible();
    expect(screen.getByText("彩排", { exact: true })).toBeVisible();
    expect(screen.getByText("/rɪˈhɝsəl/")).toBeVisible();
    const en = screen.getByRole("button", { name: "播放英语：rehearsal" });
    fireEvent.click(en);
    expect(speak.mock.calls[1]?.[0]).toMatchObject({
      text: "rehearsal",
      lang: "en-US",
      voice: { name: "Samantha" },
    });
    fireEvent.click(screen.getByRole("button", { name: /朗读对比词 練習/ }));
    expect(speak.mock.calls[2]?.[0]).toMatchObject({
      text: "れんしゅう",
      lang: "ja-JP",
      voice: { name: "Kyoko" },
    });
    fireEvent.click(en);
    expect(props.onFlip).not.toHaveBeenCalled();
    cancel.mockClear();
    rerender(<PracticeCard {...props} mode="listening" flipped={false} />);
    expect(cancel).toHaveBeenCalledTimes(1);
  });
  it("does not silently read English with Japanese voices or break grading if a device cannot speak", () => {
    const { speak, voices } = speechHarness();
    voices.splice(1);
    expect(speakEnglish("rehearsal")).toBe(false);
    expect(speak).not.toHaveBeenCalled();
    voices.splice(0);
    expect(speakEnglish("rehearsal")).toBe(true);
    expect(speak.mock.calls[0]?.[0].voice).toBeUndefined();
    speak.mockImplementation(() => {
      throw new Error("voice service unavailable");
    });
    expect(speakJa("てすと")).toBe(false);
    expect(speakEnglish("test")).toBe(false);
    vi.stubGlobal("speechSynthesis", undefined);
    const flip = vi.fn();
    render(<PracticeCard {...props} onFlip={flip} mode="chinese" flipped />);
    fireEvent.click(screen.getByRole("button", { name: "播放英语：rehearsal" }));
    fireEvent.click(screen.getByRole("button", { name: "翻回题面" }));
    expect(flip).toHaveBeenCalledOnce();
  });
  it("never reveals supplements in a picture quiz until that specific item is opened", () => {
    const edit = vi.fn();
    render(<PictureGallery cards={[card, starter("カジュアル")]} edit={edit} />);
    fireEvent.click(screen.getByRole("button", { name: "看图自测" }));
    expect(screen.queryByText("词义对比")).toBeNull();
    expect(screen.queryByText("casual")).toBeNull();
    expect(screen.queryByRole("button", { name: /播放英语/ })).toBeNull();
    fireEvent.click(screen.getAllByText("点图看答案")[0]!);
    const target = within(screen.getAllByRole("listitem")[0]!);
    expect(target.getByRole("button", { name: "播放英语：rehearsal" })).toBeVisible();
    expect(screen.queryByText("casual")).toBeNull();
    expect(edit).not.toHaveBeenCalled();
  });
  it("keeps embedded and device hints above inferred ones", () => {
    const original = { ...card, example_zh: "译文\n【配图1】21 个人线索" };
    const device = new Map([[card.word, ["设备线索", 22] as const]]);
    const { rerender } = render(
      <PictureGallery cards={[original]} edit={vi.fn()} device={device} />,
    );
    const src = () => screen.getByRole("img").querySelector("img")?.getAttribute("src");
    expect(src()).toBe("/mnemonic-v2/021.webp");
    rerender(<PictureGallery cards={[card]} edit={vi.fn()} device={device} />);
    expect(src()).toBe("/mnemonic-v2/022.webp");
    rerender(<PictureGallery cards={[card]} edit={vi.fn()} />);
    expect(src()).toBe("/mnemonic-v2/601.webp");
    expect(original.example_zh).toBe("译文\n【配图1】21 个人线索");
  });
  it("keeps playback outside the edit action and leaves word data untouched", () => {
    const { speak } = speechHarness();
    const original = structuredClone(card);
    const edit = vi.fn();
    render(
      <ul>
        <WordRow card={card} edit={edit} />
      </ul>,
    );
    fireEvent.click(screen.getByRole("button", { name: "播放英语：rehearsal" }));
    expect(speak).toHaveBeenCalledOnce();
    expect(edit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("彩排"));
    expect(edit).not.toHaveBeenCalled();
    expect(screen.getByText("本番前にリハーサルをする。")).toBeInTheDocument();
    expect(screen.getByText("ほんばんまえにリハーサルをする。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /朗读例句/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "编辑" }));
    expect(edit).toHaveBeenCalledWith(original);
    expect(card).toEqual(original);
  });
});
