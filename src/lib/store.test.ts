import { expect, it, vi } from "vitest";
import { cloudRepo } from "./store";

const request = vi.hoisted(() => vi.fn<typeof fetch>());

vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    supabase: createClient("https://vocab.test", "test", {
      auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
      global: { fetch: request },
    }),
  };
});

it("uses a consistent account and unique sort order across a large import", async () => {
  const cards = Array.from({ length: 1100 }, (_, i) => ({
    id: String(i).padStart(4, "0"),
    created_at: "2026-01-01T00:00:00Z",
  }));
  const pages: URLSearchParams[] = [];
  request.mockImplementation(async (input) => {
    const { searchParams } = new URL(String(input));
    pages.push(searchParams);
    const from = Number(searchParams.get("offset"));
    return Response.json(cards.slice(from, from + Number(searchParams.get("limit"))));
  });
  const result = await cloudRepo("owner").list();
  expect(pages.map((p) => p.get("offset"))).toEqual(["0", "1000"]);
  for (const page of pages) {
    expect(page.get("order")).toBe("created_at.desc,id.asc");
    expect(page.get("user_id")).toBe("eq.owner");
  }
  expect(result).toEqual(cards);
});
