import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "@/lib/cards";
import { cloudRepo, localRepo } from "@/lib/store";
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

function fixture() {
  if (!ReviewPage) throw new Error("The review route has no component");
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const card = (word: string, last_result: Card["last_result"], last_reviewed_at: string | null): Card => ({
    id: word, word, reading: "", meaning: "", example: "", example_zh: "",
    stage: 0, due_at: tomorrow.toISOString(), correct_count: 0, wrong_count: 0,
    last_result, last_reviewed_at, created_at: today.toISOString(), updated_at: today.toISOString(),
  });
  localStorage.setItem(storageKey, JSON.stringify([
    card("自習", "again", today.toISOString()),
    card("復習", "good", today.toISOString()),
    card("昨日", "again", yesterday.toISOString()),
    { ...card("未学習", null, null), due_at: today.toISOString() },
  ]));

  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReviewPage />
    </QueryClientProvider>,
  );
}

describe("daily review results", () => {
  beforeEach(() => localStorage.clear());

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

  it("leaves the current card in place if saving an answer fails", async () => {
    fixture();
    const save = vi.spyOn(localRepo, "saveReview").mockRejectedValueOnce(new Error("无法保存"));
    try {
      fireEvent.click(await screen.findByRole("button", { name: "重练没记住的词" }));
      fireEvent.click(screen.getByRole("button", { name: "显示答案" }));
      const remember = screen.getByRole("button", { name: "记住了" });
      fireEvent.click(remember);
      await waitFor(() => {
        expect(save).toHaveBeenCalledTimes(1);
        expect(remember).toBeEnabled();
      });
      expect(screen.getByText("剩余 1")).toBeInTheDocument();
      const cards = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as Card[];
      expect(cards.find((card) => card.word === "自習")).toMatchObject({ last_result: "again", correct_count: 0 });
    } finally {
      save.mockRestore();
    }
  });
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
