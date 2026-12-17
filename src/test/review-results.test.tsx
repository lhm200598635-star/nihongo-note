import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "@/lib/cards";
import { nextTokyoDayStart, tokyoDayStart } from "@/lib/history";
import { cloudRepo, localRepo } from "@/lib/store";
import * as speech from "@/lib/speech";
import { DAILY_NEW_LIMIT, DAILY_REVIEW_LIMIT, dailyPlan, readDailyNewCards } from "@/lib/study";
import { Route } from "@/routes/index";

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
    id: word, word, reading: "", meaning: "", example: "", example_zh: "",
    stage: 0, due_at: timestamp, correct_count: 0, wrong_count: 0,
    last_result: null, last_reviewed_at: null, created_at: timestamp, updated_at: timestamp,
    ...patch,
  };
}

function fixture(initialCards?: Card[]) {
  if (!ReviewPage) throw new Error("The review route has no component");
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const dueTomorrow = tomorrow.toISOString();
  localStorage.setItem(storageKey, JSON.stringify(initialCards ?? [
    makeCard("自習", dueTomorrow, { last_result: "again", last_reviewed_at: today.toISOString() }),
    makeCard("復習", dueTomorrow, { last_result: "good", last_reviewed_at: today.toISOString() }),
    makeCard("昨日", dueTomorrow, { last_result: "again", last_reviewed_at: yesterday.toISOString() }),
    makeCard("未学習", today.toISOString(), {
      meaning: "还没学过\n【Preply 2026-12-01 原文】まだ勉強していません。",
      example: "未学習の単語を確認します。",
    }),
  ]));

  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReviewPage />
    </QueryClientProvider>,
  );
}

describe("daily review results", () => {
  beforeEach(() => localStorage.clear());

  it("shows the next card before saving and reloads the full lists only after the round", async () => {
    const now = new Date();
    let finishSave!: () => void;
    let finishRefresh!: () => void;
    const saveDelay = new Promise<void>((resolve) => { finishSave = resolve; });
    const refreshDelay = new Promise<void>((resolve) => { finishRefresh = resolve; });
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
      fireEvent.click(screen.getByRole("button", { name: "没记住" }));

      expect(screen.getByText("剩余 1 · 正在保存")).toBeInTheDocument();
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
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

      await screen.findByText("答对 1 个词 · 作答 2 次");
      expect(list).toHaveBeenCalledTimes(2);
      expect(history).toHaveBeenCalledTimes(2);
      const panel = within(screen.getByRole("region", { name: "今日复习结果" }));
      expect(panel.getByText("未学習")).toBeInTheDocument();
      expect(panel.getByRole("button", { name: "没记住 1" })).toBeInTheDocument();
      expect(panel.getByRole("button", { name: "记住 1" })).toBeInTheDocument();
      expect((await localRepo.listReviewEvents()).map(({ card_id, result }) => [card_id, result]))
        .toEqual([["未学習", "again"], ["次のカード", "good"]]);

      const cards = await readCards();
      expect(dailyPlan(cards, new Date(), new Set()).due).toEqual([]);
      const tomorrow = nextTokyoDayStart(new Date());
      expect(dailyPlan(cards, tomorrow, new Set()).reviews.map(({ id }) => id)).toContain("未学習");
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
    expect(cards.find((card) => card.word === "自習")).toMatchObject({ last_result: "good", correct_count: 1 });
  });

  it("retests the reviewed history group once and moves cards to their latest result", async () => {
    const now = new Date();
    const cutoff = tokyoDayStart(now).getTime();
    fixture([
      makeCard("試験", now.toISOString(), {
        last_result: "good", last_reviewed_at: new Date(cutoff - 1000).toISOString(),
      }),
      makeCard("昨日", now.toISOString(), {
        last_result: "again", last_reviewed_at: new Date(cutoff - 2000).toISOString(),
      }),
      makeCard("今日", now.toISOString(), { last_result: "good", last_reviewed_at: now.toISOString() }),
    ]);
    const history = within(await screen.findByRole("region", { name: "历史学习记录" }));
    expect(history.getByRole("button", { name: "已复习 2" })).toHaveAttribute("aria-pressed", "true");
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
    expect(completed.getByRole("button", { name: "已复习 2" })).toBeInTheDocument();
    fireEvent.click(completed.getByRole("button", { name: "没记住 1" }));
    expect(completed.getByText("試験")).toBeInTheDocument();
    expect(completed.queryByText("昨日")).not.toBeInTheDocument();
    fireEvent.click(completed.getByRole("button", { name: "记住 1" }));
    expect(completed.getByText("昨日")).toBeInTheDocument();
    expect(completed.queryByText("試験")).not.toBeInTheDocument();
    const events = await localRepo.listReviewEvents();
    expect(events.map(({ card_id, result }) => [card_id, result])).toEqual([
      ["試験", "good"], ["試験", "again"], ["昨日", "again"], ["昨日", "good"],
    ]);
  });

  it("shows an empty historical state without counting never-studied words", async () => {
    fixture([makeCard("未学習", new Date().toISOString())]);
    const history = within(await screen.findByRole("region", { name: "历史学习记录" }));
    expect(await history.findByText("暂无可确认的历史复习记录，从未学习的单词不计入。")).toBeInTheDocument();
    expect(history.getByRole("button", { name: "已复习 0" })).toBeInTheDocument();
    expect(history.getByRole("button", { name: "没记住 0" })).toBeInTheDocument();
    expect(history.getByRole("button", { name: "记住 0" })).toBeInTheDocument();
  });

  it("returns to the unsaved card when saving fails after showing the next card", async () => {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 86_400_000).toISOString();
    fixture([
      makeCard("自習", yesterday, { last_result: "again", last_reviewed_at: yesterday }),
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
      expect(within(screen.getByRole("region", { name: "词卡答案" })).getByText("自習")).toBeInTheDocument();
      const cards = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as Card[];
      expect(cards.find((card) => card.word === "自習")).toMatchObject({ last_result: "again", correct_count: 0 });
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
    expect(readDailyNewCards("local", new Date().toDateString()).has("未学習")).toBe(true);
  });

  it("shows written Japanese and uses the optional kana for example playback", async () => {
    const example = "朝は音楽を聞きます。";
    const reading = "あさはおんがくをききます。";
    fixture([makeCard("音楽", new Date().toISOString(), {
      example: `${example}\n【假名】${reading}`,
      example_zh: "早上我会听音乐。",
    })]);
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
      expect(speak).toHaveBeenCalledWith("未学習");
      fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
      expect(screen.getByText("未学習", { exact: true })).toBeInTheDocument();
    } finally {
      speak.mockRestore();
    }
  });
});

it("gives tomorrow's missed-then-remembered card priority and caps the daily workload", () => {
  const today = new Date(2026, 11, 8, 12);
  const yesterday = new Date(2026, 11, 7, 12);
  const old = Array.from({ length: 30 }, (_, i) => makeCard(`old-${i}`, yesterday.toISOString(), {
    stage: 2, correct_count: 2, last_result: "good", last_reviewed_at: yesterday.toISOString(),
  }));
  const fresh = Array.from({ length: 12 }, (_, i) => makeCard(`new-${i}`, today.toISOString()));
  const missedYesterday = makeCard("重ねる", today.toISOString(), {
    stage: 1, correct_count: 1, wrong_count: 1, last_result: "good", last_reviewed_at: yesterday.toISOString(),
  });
  const cards = [...old, ...fresh, missedYesterday];
  const plan = dailyPlan(cards, today, new Set(["new-studied-earlier"]));

  expect(plan.reviews).toHaveLength(DAILY_REVIEW_LIMIT);
  expect(plan.reviews[0]).toBe(missedYesterday);
  expect(plan.newCards).toHaveLength(DAILY_NEW_LIMIT - 1);
});

it("preserves both cloud review results when a second device submits a stale copy", async () => {
  const timestamp = "2026-02-08T00:00:00.000Z";
  const original: Card = {
    id: "card-1", word: "復習", reading: "ふくしゅう", meaning: "复习", example: "", example_zh: "",
    stage: 0, due_at: timestamp, correct_count: 0, wrong_count: 0,
    last_result: null, last_reviewed_at: null, created_at: timestamp, updated_at: timestamp,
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
        ...JSON.parse(String(init.body)) as Partial<Card>,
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

    expect(first).toMatchObject({ correct_count: 1, wrong_count: 0, stage: 1, last_result: "good" });
    expect(second).toMatchObject({ correct_count: 1, wrong_count: 1, stage: 0, last_result: "again" });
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
    return Response.json(user === "eq.user-a" ? [{
      id: "event-a", card_id: "card-a", result: "good", reviewed_at: "2026-02-08T00:00:00.000Z",
    }] : []);
  });

  try {
    await expect(cloudRepo("user-a").listReviewEvents()).resolves.toHaveLength(1);
    await expect(cloudRepo("user-b").listReviewEvents()).resolves.toHaveLength(0);
    expect(requestedUsers).toEqual(["eq.user-a", "eq.user-b"]);
  } finally {
    cloudFetch.mockReset();
  }
});
