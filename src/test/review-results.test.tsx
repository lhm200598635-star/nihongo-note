import { Route as MistakesRoute } from "@/routes/mistakes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "@/lib/cards";
import { nextTokyoDayStart, tokyoDayStart } from "@/lib/history";
import { review } from "@/lib/srs";
import { cloudRepo, localRepo } from "@/lib/store";
import * as speech from "@/lib/speech";
import { DAILY_NEW_LIMIT, DAILY_TARGET, dailyPlan, readDailyNewCards } from "@/lib/study";
import { Route } from "@/routes/index";
import { Route as WordsRoute } from "@/routes/words";
import { Route as StatsRoute } from "@/routes/stats";

const cloudFetch = vi.hoisted(() => vi.fn<typeof fetch>());

vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    supabase: createClient("https://vocab.test", "test-key", {
      auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
      global: { fetch: cloudFetch },
    }),
  };
});

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ session: null, ready: true }),
}));

const storageKey = "jpnote.cards.v1";
const ReviewPage = Route.options.component;

function makeCard(word: string, timestamp: string, patch: Partial<Card> = {}): Card {
  return {
    id: word,
    word,
    reading: "",
    meaning: "",
    example: "",
    example_zh: "",
    stage: 0,
    due_at: timestamp,
    correct_count: 0,
    wrong_count: 0,
    last_result: null,
    last_reviewed_at: null,
    created_at: timestamp,
    updated_at: timestamp,
    ...patch,
  };
}

function fixture(initialCards?: Card[], Page = ReviewPage) {
  if (!Page) throw new Error("The review route has no component");
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const dueTomorrow = tomorrow.toISOString();
  localStorage.setItem(
    storageKey,
    JSON.stringify(
      initialCards ?? [
        makeCard("自習", dueTomorrow, {
          last_result: "again",
          last_reviewed_at: today.toISOString(),
        }),
        makeCard("復習", dueTomorrow, {
          last_result: "good",
          last_reviewed_at: today.toISOString(),
        }),
        makeCard("昨日", dueTomorrow, {
          last_result: "again",
          last_reviewed_at: yesterday.toISOString(),
        }),
        makeCard("未学習", today.toISOString(), {
          meaning: "还没学过\n【Preply 2026-12-01 原文】まだ勉強していません。",
          example: "未学習の単語を確認します。",
        }),
      ],
    ),
  );

  render(
    <QueryClientProvider client={new QueryClient()}>
      <Page />
    </QueryClientProvider>,
  );
}

describe("daily review results", () => {
  beforeEach(() => localStorage.clear());

  it("paginates mistakes and separates the source from the meaning", async () => {
    const now = new Date().toISOString();
    fixture(
      Array.from({ length: 101 }, (_, i) =>
        makeCard("錯" + i, now, {
          wrong_count: 101 - i,
          meaning: i === 0 ? "中文释义\n【Preply 课堂原文】日本語の文" : "",
        }),
      ),
      MistakesRoute.options.component,
    );
    expect(await screen.findByText(/共 101 个错题/)).toBeVisible();
    expect(screen.getByText("中文释义")).toBeVisible();
    expect(screen.getByText("日本語の文")).toBeVisible();
    expect(screen.queryByText("錯50")).toBeNull();
    fireEvent.click(screen.getByText("加载更多（还有 51 个）"));
    expect(screen.getByText("錯99")).toBeVisible();
    fireEvent.click(screen.getByText("加载更多（还有 1 个）"));
    expect(screen.getByText("錯100")).toBeVisible();
    expect(screen.queryByText(/加载更多/)).toBeNull();
  });

  it("distinguishes completed extra practice from the rest of the deck", async () => {
    const now = new Date().toISOString();
    fixture(
      Array.from({ length: 6486 }, (_, i) =>
        makeCard(
          "語" + i,
          now,
          i < 285 ? { last_reviewed_at: now, last_result: "good", correct_count: 1 } : {},
        ),
      ),
    );
    expect(await screen.findByText("已练 285 / 285 个")).toBeVisible();
    expect(screen.getByText("今日计划剩余 0 个 · 词库待学总数 6201 个")).toBeVisible();
    expect(screen.getByText(/超额加练会同步增加/)).toBeVisible();
  });

  it("reports both counts on stats after extra practice", async () => {
    const now = new Date().toISOString();
    fixture(Array.from({length: 6486}, (_, i) => makeCard("語" + i, now,
      i < 285 ? {last_reviewed_at: now, last_result: "good", correct_count: 1} : {})),
      StatsRoute.options.component);
    expect((await screen.findByText("今日计划剩余")).nextElementSibling).toHaveTextContent(/^0$/);
    await waitFor(() => expect(screen.getByText("词库待学总数").nextElementSibling).toHaveTextContent(/^6201$/));
    expect(screen.getByText(/按当前词卡累计作答次数计算/)).toBeVisible();
  });

  it("hides duplicate context and toggles the example reading without grading", async () => {
    fixture([
      makeCard("弾圧", new Date().toISOString(), {
        reading: "だんあつ",
        meaning: "镇压\n【Preply 课堂原文】弾圧（だんあつ）",
        example: "弾圧に抗議した。\n【假名】だんあつにこうぎした。",
        stage: 4,
      }),
    ]);
    fireEvent.click(await screen.findByText("开始今日小轮"));
    fireEvent.click(screen.getByText("显示答案"));
    expect(screen.getByText("记住了 → 15 天后")).toBeVisible();
    expect(screen.queryByText("弾圧（だんあつ）")).toBeNull();
    fireEvent.click(screen.getByText("隐藏注音"));
    expect(screen.queryByText("だんあつにこうぎした。")).toBeNull();
    fireEvent.click(screen.getByText("显示注音"));
    expect(screen.getByText("だんあつにこうぎした。")).toBeVisible();
  });

  it("can hide and restore readings in the read-only word details", async () => {
    fixture(
      [
        makeCard("駅前", new Date().toISOString(), {
          example: "駅前で会う。\n【假名】えきまえであう。",
        }),
      ],
      WordsRoute.options.component,
    );
    fireEvent.click(await screen.findByText("駅前"));
    fireEvent.click(screen.getByText("隐藏注音"));
    expect(screen.queryByText("えきまえであう。")).toBeNull();
    fireEvent.click(screen.getByText("显示注音"));
    expect(screen.getByText("えきまえであう。")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renders a 6588-card deck in pages and resets on each query change", async () => {
    const due = new Date().toISOString();
    fixture(
      Array.from({ length: 6588 }, (_, i) => makeCard("語彙" + i, due)),
      WordsRoute.options.component,
    );
    const more = await screen.findByText("加载更多（还有 6538 个）");
    expect(screen.queryByText("語彙50")).toBeNull();
    fireEvent.click(more);
    expect(screen.getByText("語彙99")).toBeVisible();
    expect(screen.queryByText("語彙100")).toBeNull();
    const search = screen.getByLabelText("搜索");
    fireEvent.change(search, { target: { value: "語彙1" } });
    expect(screen.getByText("加载更多（还有 1061 个）")).toBeVisible();
    fireEvent.change(search, { target: { value: "" } });
    expect(screen.getByText("加载更多（还有 6538 个）")).toBeVisible();
  });

  it("shows no accuracy before grading and caps pending words like the daily plan", async () => {
    fixture(
      Array.from({ length: 60 }, (_, i) => makeCard("語" + i, new Date().toISOString())),
      StatsRoute.options.component,
    );
    expect(await screen.findByText("新词 50 · 到期旧词 0 · 错题 0")).toBeVisible();
    expect(screen.getByText("按当前词卡累计作答次数计算，含重练")).toBeVisible();
    expect(screen.getByText("词库待学总数").parentElement).toHaveTextContent("60");
    expect(screen.getByText("今日计划剩余").parentElement).toHaveTextContent("50");
    expect(screen.getByText("正确率").parentElement).toHaveTextContent("—");
    expect(screen.getByText("七天记忆保持率").parentElement).toHaveTextContent("—");
    const next = screen.getByRole("button",{name:"下个月"});
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByRole("button",{name:"上个月"}));
    expect(next).toBeEnabled();
    fireEvent.click(next);
    expect(next).toBeDisabled();
  });

  it("shows a real zero after a miss and separates review words from new words", async () => {
    const past = new Date(Date.now() - 3 * 86_400_000).toISOString();
    fixture(
      [
        makeCard("旧", past, { last_result: "again", last_reviewed_at: past, wrong_count: 1 }),
        makeCard("新", past),
      ],
      StatsRoute.options.component,
    );
    expect(await screen.findByText("新词 1 · 到期旧词 0 · 错题 1")).toBeVisible();
    expect(screen.getByText("0%")).toBeVisible();
  });

  it("retries a final miss once and finishes even after a second miss", async () => {
    fixture([makeCard("単語", new Date().toISOString())]);
    fireEvent.click(await screen.findByText("开始今日小轮"));
    fireEvent.click(screen.getByText("显示答案"));
    fireEvent.click(screen.getByRole("button", { name: "没记住" }));
    fireEvent.click(await screen.findByText("显示答案"));
    expect(screen.getByText("没记住 → 1 天后")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "没记住" }));
    expect(await screen.findByText("答对 0 个词 · 作答 2 次")).toBeVisible();
    expect(screen.getByRole("button", { name: "已复习 1" })).toBeVisible();
    expect(await localRepo.listReviewEvents()).toHaveLength(2);
  });

  it("shows the next card before saving and reloads the full lists only after the round", async () => {
    const now = new Date();
    let finishSave!: () => void;
    let finishRefresh!: () => void;
    const saveDelay = new Promise<void>((resolve) => {
      finishSave = resolve;
    });
    const refreshDelay = new Promise<void>((resolve) => {
      finishRefresh = resolve;
    });
    const persist = localRepo.saveReview;
    const readCards = localRepo.list;
    const save = vi.spyOn(localRepo, "saveReview").mockImplementationOnce(async (card, result) => {
      await saveDelay;
      return persist(card, result);
    });
    const list = vi.spyOn(localRepo, "list");
    const history = vi.spyOn(localRepo, "listReviewEvents");
    fixture([
      makeCard("未学習", new Date(now.getTime() - 1000).toISOString()),
      makeCard("次のカード", now.toISOString()),
    ]);

    try {
      fireEvent.click(await screen.findByRole("button", { name: "开始今日小轮" }));
      expect(screen.getByText("未学習", { exact: true })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
      expect(screen.getByText("轮末重练一次 · 明天复习")).toBeInTheDocument();
      expect(screen.getByText("记住了 → 1 天后")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "没记住" }));

      expect(screen.getByText("剩余 2 · 正在保存")).toBeInTheDocument();
      expect(Number(screen.getByRole("progressbar").getAttribute("aria-valuenow"))).toBeCloseTo(
        100 / 3,
      );
      expect(screen.getByText("次のカード", { exact: true })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
      expect(screen.getByRole("button", { name: "记住了" })).toBeDisabled();

      finishSave();
      await waitFor(() => expect(screen.getByRole("button", { name: "记住了" })).toBeEnabled());
      expect(list).toHaveBeenCalledTimes(1);
      expect(history).toHaveBeenCalledTimes(1);
      list.mockImplementationOnce(async () => {
        await refreshDelay;
        return readCards();
      });
      fireEvent.click(screen.getByRole("button", { name: "记住了" }));

      await screen.findByText("剩余 1");
      expect(screen.getByText("未学習", { exact: true })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
      expect(screen.getByText("没记住 → 1 天后")).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "没记住" }));
      await screen.findByText("答对 1 个词 · 作答 3 次");
      expect(list).toHaveBeenCalledTimes(2);
      expect(history).toHaveBeenCalledTimes(2);
      const panel = within(screen.getByRole("region", { name: "今日复习结果" }));
      expect(panel.getByText("未学習")).toBeInTheDocument();
      expect(panel.getByRole("button", { name: "没记住 1" })).toBeInTheDocument();
      expect(panel.getByRole("button", { name: "记住 1" })).toBeInTheDocument();
      expect(
        (await localRepo.listReviewEvents()).map(({ card_id, result }) => [card_id, result]),
      ).toEqual([
        ["未学習", "again"],
        ["次のカード", "good"],
        ["未学習", "again"],
      ]);

      const cards = await readCards();
      expect(dailyPlan(cards, new Date(), new Set()).due).toEqual([]);
      const tomorrow = nextTokyoDayStart(new Date());
      expect(dailyPlan(cards, tomorrow, new Set()).reviews.map(c => c.id)).toEqual(["未学習", "次のカード"]);
    } finally {
      finishSave();
      finishRefresh();
      save.mockRestore();
      list.mockRestore();
      history.mockRestore();
    }
  });

  it("filters by today's latest result and moves a remembered retry to the correct group", async () => {
    fixture();
    const panel = within(await screen.findByRole("region", { name: "今日复习结果" }));
    expect(panel.getByRole("button", { name: "已复习 2" })).toBeInTheDocument();
    expect(panel.getByRole("button", { name: "没记住 1" })).toHaveAttribute("aria-pressed", "true");
    expect(panel.getByText("自習")).toBeInTheDocument();
    expect(panel.queryByText("昨日")).not.toBeInTheDocument();

    fireEvent.click(panel.getByRole("button", { name: "重练没记住的词" }));
    expect(screen.getByText("剩余 1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
    fireEvent.click(screen.getByRole("button", { name: "记住了" }));
    const completed = within(await screen.findByRole("region", { name: "今日复习结果" }));
    expect(completed.getByRole("button", { name: "没记住 0" })).toBeInTheDocument();
    fireEvent.click(completed.getByRole("button", { name: "记住 2" }));
    expect(completed.getByText("自習")).toBeInTheDocument();
    expect(completed.getByText("復習")).toBeInTheDocument();
    expect(completed.queryByText("昨日")).not.toBeInTheDocument();
    const cards = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as Card[];
    expect(cards.find((card) => card.word === "自習")).toMatchObject({
      last_result: "good",
      correct_count: 1,
    });
  });

  it("adds one retry only within the current round, not after restart", async () => {
    const now = new Date();
    const last = new Date(now.getTime() - 3 * 86_400_000).toISOString();
    fixture([
      makeCard("落ち葉", last, { last_result: "again", last_reviewed_at: last, wrong_count: 1 }),
      ...Array.from({ length: 55 }, (_, i) => makeCard(`新語${i}`, now.toISOString())),
    ]);
    expect(await screen.findByText("已练 0 / 50 个")).toBeInTheDocument();
    expect(screen.getByText("新词 49 个 · 到期旧词 0 个 · 错题 1 个")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "开始今日小轮" }));
    fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
    expect(screen.getByText("轮末重练一次 · 明天复习")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "没记住" }));
    await screen.findByText("剩余 50");
    fireEvent.click(screen.getByRole("button", { name: "结束" }));
    expect(await screen.findByText("已练 1 / 50 个")).toBeInTheDocument();
    expect(screen.getByText("新词 49 个 · 到期旧词 0 个 · 错题 0 个")).toBeInTheDocument();
    const today = within(screen.getByRole("region", { name: "今日复习结果" }));
    expect(today.getByRole("button", { name: "没记住 1" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "开始今日小轮" }));
    expect(screen.getByText("新語0")).toBeInTheDocument();
    expect(screen.queryByText("落ち葉")).not.toBeInTheDocument();
  });

  it("retests the reviewed history group once and moves cards to their latest result", async () => {
    const now = new Date();
    const cutoff = tokyoDayStart(now).getTime();
    fixture([
      makeCard("試験", now.toISOString(), {
        last_result: "good",
        last_reviewed_at: new Date(cutoff - 1000).toISOString(),
      }),
      makeCard("昨日", now.toISOString(), {
        last_result: "again",
        last_reviewed_at: new Date(cutoff - 2000).toISOString(),
      }),
      makeCard("今日", now.toISOString(), {
        last_result: "good",
        last_reviewed_at: now.toISOString(),
      }),
    ]);
    const history = within(await screen.findByRole("region", { name: "历史学习记录" }));
    expect(history.getByRole("button", { name: "已复习 2" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(history.queryByText("今日", { exact: true })).not.toBeInTheDocument();

    fireEvent.click(await history.findByRole("button", { name: "重新测试这组（2 个）" }));
    expect(screen.getByText("試験")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
    fireEvent.click(screen.getByRole("button", { name: "没记住" }));
    await screen.findByText("剩余 1");
    expect(screen.getByText("昨日")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
    fireEvent.click(screen.getByRole("button", { name: "记住了" }));
    await screen.findByText("答对 1 个词 · 作答 2 次");

    const completed = within(screen.getByRole("region", { name: "历史学习记录" }));
    expect(completed.getByRole("button", { name: "已复习 0" })).toBeInTheDocument();
    expect(completed.queryByText("試験")).not.toBeInTheDocument();
    expect(completed.queryByText("昨日")).not.toBeInTheDocument();
    const events = await localRepo.listReviewEvents();
    expect(events.map(({ card_id, result }) => [card_id, result])).toEqual([
      ["試験", "good"],
      ["試験", "again"],
      ["昨日", "again"],
      ["昨日", "good"],
    ]);
  });

  it("shows an empty historical state without counting never-studied words", async () => {
    fixture([makeCard("未学習", new Date().toISOString())]);
    const history = within(await screen.findByRole("region", { name: "历史学习记录" }));
    expect(
      await history.findByText("暂无可确认的历史复习记录，从未学习的单词不计入。"),
    ).toBeInTheDocument();
    expect(history.getByRole("button", { name: "已复习 0" })).toBeInTheDocument();
    expect(history.getByRole("button", { name: "没记住 0" })).toBeInTheDocument();
    expect(history.getByRole("button", { name: "记住 0" })).toBeInTheDocument();
  });

  it("returns to the unsaved card when saving fails after showing the next card", async () => {
    const now = new Date();
    const lastMiss = new Date(now.getTime() - 3 * 86_400_000).toISOString();
    fixture([
      makeCard("自習", lastMiss, { last_result: "again", last_reviewed_at: lastMiss }),
      makeCard("次のカード", now.toISOString()),
    ]);
    const save = vi.spyOn(localRepo, "saveReview").mockRejectedValueOnce(new Error("无法保存"));
    try {
      fireEvent.click(await screen.findByRole("button", { name: "开始今日小轮" }));
      fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
      fireEvent.click(screen.getByRole("button", { name: "记住了" }));
      expect(screen.getByText("次のカード", { exact: true })).toBeInTheDocument();
      await waitFor(() => {
        expect(save).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("button", { name: "记住了" })).toBeEnabled();
      });
      expect(screen.getByText("剩余 2")).toBeInTheDocument();
      expect(
        within(screen.getByRole("region", { name: "词卡答案" })).getByText("自習"),
      ).toBeInTheDocument();
      const cards = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as Card[];
      expect(cards.find((card) => card.word === "自習")).toMatchObject({
        last_result: "again",
        correct_count: 0,
      });
    } finally {
      save.mockRestore();
    }
  });

  it("keeps the classroom context on the answer side in Chinese recall practice", async () => {
    fixture();
    await screen.findByRole("heading", { name: "今日小轮" });
    fireEvent.click(screen.getByRole("button", { name: "看中文说日语" }));
    fireEvent.change(screen.getByLabelText("来源"), { target: { value: "Chika 老师课堂" } });
    fireEvent.change(screen.getByLabelText("上课日期"), { target: { value: "2026-12-01" } });
    fireEvent.click(screen.getByRole("button", { name: "练这一组（1 张）" }));

    expect(screen.getByText("还没学过")).toBeInTheDocument();
    expect(screen.queryByText("まだ勉強していません。")).not.toBeInTheDocument();
    expect(screen.queryByText("未学習", { exact: true })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
    expect(screen.getByText("まだ勉強していません。")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "记住了" }));
    await screen.findByText("答对 1 个词 · 作答 1 次");
    expect(readDailyNewCards("local", tokyoDayStart().toISOString()).has("未学習")).toBe(true);
  });

  it("shows written Japanese and uses the optional kana for example playback", async () => {
    const example = "朝は音楽を聞きます。";
    const reading = "あさはおんがくをききます。";
    fixture([
      makeCard("音楽", new Date().toISOString(), {
        example: `${example}\n【假名】${reading}`,
        example_zh: "早上我会听音乐。",
      }),
    ]);
    const speak = vi.spyOn(speech, "speakJa").mockReturnValue(true);
    try {
      fireEvent.click(await screen.findByRole("button", { name: "开始今日小轮" }));
      fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
      const answer = within(screen.getByRole("region", { name: "词卡答案" }));
      expect(answer.getByText(example)).toBeInTheDocument();
      expect(answer.getByText(reading)).toBeInTheDocument();
      expect(answer.getByText("早上我会听音乐。")).toBeInTheDocument();
      fireEvent.click(answer.getByRole("button", { name: /^朗读例句/ }));
      expect(speak).toHaveBeenCalledWith(reading);
    } finally {
      speak.mockRestore();
    }
  });

  it("keeps the written answer hidden until the learner reveals it in listening mode", async () => {
    fixture();
    const speak = vi.spyOn(speech, "speakJa").mockReturnValue(true);
    try {
      fireEvent.click(await screen.findByRole("button", { name: "听音猜意思" }));
      fireEvent.click(screen.getByRole("button", { name: "开始今日小轮" }));
      expect(screen.queryByText("未学習", { exact: true })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "播放日语" }));
      expect(speak).toHaveBeenCalledExactlyOnceWith("未学習。未学習の単語を確認します。");
      expect(screen.queryByText("未学習の単語を確認します。")).not.toBeInTheDocument();
      expect(screen.queryByText(/还没学过|まだ勉強していません/)).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
      expect(screen.getByText("未学習", { exact: true })).toBeInTheDocument();
    } finally {
      speak.mockRestore();
    }
  });
});

it("prioritizes a due recovered card after fifteen days and caps the daily workload", () => {
  const today = new Date(2026, 11, 8, 12);
  const lastReview = new Date(2026, 10, 23, 12).toISOString();
  const old = Array.from({ length: 60 }, (_, i) =>
    makeCard(`old-${i}`, today.toISOString(), {
      stage: 2,
      correct_count: 2,
      last_result: "good",
      last_reviewed_at: lastReview,
    }),
  );
  const fresh = Array.from({ length: 32 }, (_, i) => makeCard(`new-${i}`, today.toISOString()));
  const recovered = makeCard("重ねる", today.toISOString(), {
    stage: 1,
    correct_count: 1,
    wrong_count: 1,
    last_result: "good",
    last_reviewed_at: lastReview,
  });
  const learned = makeCard("new-studied-earlier", today.toISOString(), {
    last_result: "good",
    last_reviewed_at: today.toISOString(),
    correct_count: 1,
  });
  const cards = [...old, ...fresh, recovered, learned];
  const plan = dailyPlan(cards, today, new Set(["new-studied-earlier"]));

  expect(plan.reviews).toHaveLength(DAILY_TARGET - DAILY_NEW_LIMIT);
  expect(plan.reviews[0]).toBe(recovered);
  expect(plan.newCards).toHaveLength(DAILY_NEW_LIMIT - 1);
  expect(plan.round.slice(0, 4)).toEqual([recovered, fresh[0], old[0], fresh[1]]);
  expect(new Set(plan.round.map((card) => card.id)).size).toBe(49);
});

describe("daily round size", () => {
  const now = new Date("2026-12-22T03:00:00Z");
  const today = now.toISOString();
  const oldDate = "2026-12-15T03:00:00Z";
  const fresh = Array.from({ length: 100 }, (_, i) => makeCard(`fresh-${i}`, today));
  const old = Array.from({ length: 100 }, (_, i) =>
    makeCard(`old-${i}`, oldDate, {
      last_result: "again",
      last_reviewed_at: oldDate,
      wrong_count: 2,
    }),
  );

  it.each([
    [0, 50],
    [5, 45],
    [12, 45],
    [42, 45],
    [70, 45],
  ])("fills the daily plan for %i due reviews with %i new words", (count, newCount) => {
    const plan = dailyPlan([...old.slice(0, count), ...fresh], now, new Set());
    expect(plan.newCards).toHaveLength(newCount);
    expect(plan.reviews).toHaveLength(Math.min(count, 5));
    expect(new Set(plan.round.map((c) => c.id)).size).toBe(plan.round.length);
  });

  it("caps missed items even when no other words are available", () => {
    const done = fresh.slice(0, 20).map((card) => review(card, "good", now));
    expect(dailyPlan([...done, ...old], now, new Set()).round).toHaveLength(5);
    expect(dailyPlan(old, now, new Set()).round).toHaveLength(5);
    expect(dailyPlan([...old, ...fresh.slice(0, 1)], now, new Set()).reviews).toHaveLength(5);
  });

  it("reserves 25 new, 20 regular and 5 missed without class or mastery cards, including after a device switch", () => {
    const regular = old.map(c => ({ ...c, id: "ok-" + c.id, last_result: "good" as const, stage: 2 }));
    const deck = [...old, ...fresh, ...regular];
    const plan = dailyPlan(deck, now, new Set());
    expect([plan.newCards.length, plan.regular.length, plan.mistakes.length]).toEqual([25, 20, 5]);
    expect(new Set(plan.round.map(c => c.id)).size).toBe(50);
    const attempted = [plan.mistakes[0]!, plan.regular[0]!, plan.newCards[0]!];
    const remaining = deck.filter(c => !attempted.includes(c));
    const graded = attempted.map(c => review(c, "again", now));
    const events = attempted.slice(0, 2).map(c => ({
      id: "event-" + c.id, card_id: c.id, result: c.last_result!, reviewed_at: oldDate,
    }));
    const resumed = dailyPlan([...remaining, ...graded], now, new Set(), events);
    expect([resumed.newCards.length, resumed.regular.length, resumed.mistakes.length]).toEqual([24, 19, 4]);
    expect(resumed.round.some(c => attempted.some(a => c.id === a.id))).toBe(false);
  });

  it("does not pull missed words or future reviews forward to meet the minimum", () => {
    const yesterday = "2026-12-21T03:00:00Z";
    const pending = makeCard("miss", "2026-12-22T15:00:00Z", {
      last_result: "again",
      last_reviewed_at: yesterday,
    });
    const later = makeCard("later", "2026-12-22T15:00:00Z", {
      last_result: "good",
      last_reviewed_at: yesterday,
    });
    const available = fresh.slice(0, 5);
    const plan = dailyPlan([...available, pending, later], now, new Set());
    expect(plan.due).toEqual(available);
    expect(plan.round).toEqual(available);
  });

  it("continues the same 50 words on another device with an empty progress cache", () => {
    const done = fresh.slice(0, 50).map((card) => ({
      ...card,
      last_reviewed_at: today,
      last_result: "again" as const,
      wrong_count: 1,
    }));
    const later = fresh.slice(50);
    expect(dailyPlan([...done.slice(0, 7), ...later], now, new Set()).round).toHaveLength(43);
    expect(dailyPlan([...done, ...later], now, new Set()).round).toHaveLength(0);
    const tomorrow = dailyPlan([...done, ...later], nextTokyoDayStart(now), new Set());
    expect(tomorrow.reviews).toEqual(done.slice(0, 5));
    expect(tomorrow.newCards).toEqual(later.slice(0, 45));
  });

  it("keeps introducing words over two weeks even if every answer is a miss", () => {
    const deck = new Map<string, Card>();
    for (let i = 0; i < 750; i++) {
      const card = makeCard(`word-${i}`, today);
      deck.set(card.id, card);
    }
    let date = now;
    for (let day = 0; day < 14; day++) {
      const plan = dailyPlan([...deck.values()], date, new Set());
      expect(plan.round.length).toBe(50);
      expect(plan.newCards.length).toBeGreaterThanOrEqual(45);
      for (const card of plan.round) {
        if (card.last_reviewed_at) {
          const elapsed = (date.getTime() - Date.parse(card.last_reviewed_at)) / 86_400_000;
          expect(elapsed).toBeGreaterThanOrEqual(1);
        }
        deck.set(card.id, review(card, "again", date));
      }
      expect(dailyPlan([...deck.values()], date, new Set()).round).toHaveLength(0);
      date = new Date(date.getTime() + 86_400_000);
    }
  });
});

it("preserves both cloud review results when a second device submits a stale copy", async () => {
  const timestamp = "2026-02-08T00:00:00.000Z";
  const original: Card = {
    id: "card-1",
    word: "復習",
    reading: "ふくしゅう",
    meaning: "复习",
    example: "",
    example_zh: "",
    stage: 0,
    due_at: timestamp,
    correct_count: 0,
    wrong_count: 0,
    last_result: null,
    last_reviewed_at: null,
    created_at: timestamp,
    updated_at: timestamp,
  };
  let stored = original;
  cloudFetch.mockImplementation(async (input, init) => {
    const { pathname, searchParams } = new URL(String(input));
    expect(pathname).toBe("/rest/v1/vocab_cards");
    expect(searchParams.get("id")).toBe("eq.card-1");
    expect(searchParams.get("user_id")).toBe("eq.user-1");

    if (init?.method === "PATCH") {
      if (searchParams.get("updated_at") !== `eq.${stored.updated_at}`) return Response.json([]);
      stored = {
        ...stored,
        ...(JSON.parse(String(init.body)) as Partial<Card>),
        updated_at: new Date(Date.parse(stored.updated_at) + 1000).toISOString(),
      };
    } else {
      expect(init?.method).toBe("GET");
    }
    return Response.json([stored]);
  });

  try {
    const phone = cloudRepo("user-1");
    const computer = cloudRepo("user-1");
    const first = await phone.saveReview(original, "good");
    const second = await computer.saveReview(original, "again");

    expect(first).toMatchObject({
      correct_count: 1,
      wrong_count: 0,
      stage: 1,
      last_result: "good",
    });
    expect(Date.parse(first.due_at) - Date.parse(first.last_reviewed_at!)).toBe(86_400_000);
    expect(second).toMatchObject({
      correct_count: 1,
      wrong_count: 1,
      stage: 0,
      last_result: "again",
    });
    expect(Date.parse(second.due_at) - Date.parse(second.last_reviewed_at!)).toBe(86_400_000);
    const repeat = await phone.saveReview(first, "again");
    expect(Date.parse(repeat.due_at) - Date.parse(repeat.last_reviewed_at!)).toBe(86_400_000);
    expect(second.updated_at).not.toBe(first.updated_at);
  } finally {
    cloudFetch.mockReset();
  }
});

it("keeps cloud history reads isolated by account", async () => {
  const requestedUsers: string[] = [];
  cloudFetch.mockImplementation(async (input) => {
    const url = new URL(String(input));
    expect(url.pathname).toBe("/rest/v1/vocab_review_events");
    const user = url.searchParams.get("user_id");
    requestedUsers.push(user ?? "");
    return Response.json(
      user === "eq.user-a"
        ? [
            {
              id: "event-a",
              card_id: "card-a",
              result: "good",
              reviewed_at: "2026-02-08T00:00:00.000Z",
            },
          ]
        : [],
    );
  });

  try {
    await expect(cloudRepo("user-a").listReviewEvents()).resolves.toHaveLength(1);
    await expect(cloudRepo("user-b").listReviewEvents()).resolves.toHaveLength(0);
    expect(requestedUsers).toEqual(["eq.user-a", "eq.user-b"]);
  } finally {
    cloudFetch.mockReset();
  }
});
