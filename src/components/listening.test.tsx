import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { Card } from "@/lib/cards";
import { studyContent } from "@/lib/study";
import * as speech from "@/lib/speech";
import { PracticeCard } from "./PracticeCard";

const base: Card = {
  id: "1",
  word: "一日",
  reading: "ついたち",
  meaning: "每月一号",
  example: "一日に出発します。\n【假名】ついたちにしゅっぱつします。",
  example_zh: "一号出发。\n【配图1】3 日历",
  stage: 0,
  correct_count: 0,
  wrong_count: 0,
  created_at: "",
  updated_at: "",
  last_result: null,
  last_reviewed_at: null,
  due_at: "",
};

function listen(card: Card, flipped = false) {
  return (
    <PracticeCard
      card={card}
      content={studyContent(card)}
      mode="listening"
      flipped={flipped}
      onFlip={vi.fn()}
    />
  );
}

describe("listening questions", () => {
  it("plays the kana word and complete example together, without revealing the answer", () => {
    const play = vi.spyOn(speech, "speakJa").mockReturnValue(true);
    const stop = vi.spyOn(speech, "stopSpeaking");
    try {
      const { rerender } = render(listen(base));
      const button = screen.getByRole("button", { name: "播放日语" });
      fireEvent.click(button);
      expect(play).toHaveBeenCalledExactlyOnceWith("ついたち。ついたちにしゅっぱつします。");
      expect(screen.queryByText(/一日|ついたち|一号|日历/)).toBeNull();
      expect(screen.queryByRole("img")).toBeNull();
      fireEvent.click(button);
      expect(play).toHaveBeenCalledTimes(2);
      rerender(listen(base, true));
      expect(stop).toHaveBeenCalledOnce();
      expect(screen.getByText("一日に出発します。")).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: /^朗读单词/ }));
      expect(play).toHaveBeenLastCalledWith("ついたち");
      fireEvent.click(screen.getByRole("button", { name: /^朗读例句/ }));
      expect(play).toHaveBeenLastCalledWith("ついたちにしゅっぱつします。");
    } finally {
      play.mockRestore();
      stop.mockRestore();
    }
  });

  it.each([
    ["家に帰る。\n【每周学习语境】不朗读这段", "帰る。家に帰る。"],
    ["", "帰る"],
    ["   ", "帰る"],
  ])(
    "uses written Japanese without kana and only falls back to the word if needed (%s)",
    (example, expected) => {
      const play = vi.spyOn(speech, "speakJa").mockReturnValue(true);
      try {
        render(listen({ ...base, word: "帰る", reading: "", example }));
        fireEvent.click(screen.getByRole("button", { name: "播放日语" }));
        expect(play).toHaveBeenCalledExactlyOnceWith(expected);
      } finally {
        play.mockRestore();
      }
    },
  );
});
