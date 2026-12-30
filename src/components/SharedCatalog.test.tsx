import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SharedCatalog } from "./SharedCatalog";
import { cardKey, type Card } from "@/lib/cards";
const { catalog, mutate } = vi.hoisted(() => ({ catalog: vi.fn(), mutate: vi.fn() }));
vi.mock("@/lib/store", () => ({ cloudRepo: () => ({ catalog }) }));
vi.mock("@/lib/useCards", () => ({
  useCardActions: () => ({ bulkAdd: { mutate, isPending: false } }),
}));
vi.mock("@/lib/useEnglish", () => ({ useEnglish: () => undefined }));
const a = { word: "仮名", reading: "かな", meaning: "假名", example: "", example_zh: "" };
const b = { ...a, word: "名詞", reading: "めいし", meaning: "名词" };
it("readers get a read-only view and opt into fresh copies without progress", async () => {
  catalog.mockResolvedValueOnce({ items: [a, b], more: false, owner: false });
  render(<SharedCatalog mine={[{ ...a, id: cardKey(a) } as Card]} scope="reader" />);
  fireEvent.click(await screen.findByText("名詞"));
  expect(screen.queryByText("编辑")).toBeNull();
  expect(screen.getByText("已在我的词库")).toBeDisabled();
  fireEvent.click(screen.getByText("加入当前已显示的新词（1 个）"));
  expect(mutate.mock.calls[0]?.[0]).toEqual([b]);
});
it("previews only cleaned content and never imports into the publisher", async () => {
  catalog.mockResolvedValueOnce({ items: [a], more: false, owner: true });
  render(<SharedCatalog mine={[]} scope="publisher" />);
  expect(await screen.findByText(/共享预览/)).toBeVisible();
  expect(screen.queryByText("加入我的词库")).toBeNull();
});
