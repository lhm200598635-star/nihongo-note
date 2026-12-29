import { it, expect } from "vitest";
import { revisions } from "./revisions";
import type { Card } from "./cards";

const row = { id: "9fa41b5a-5bce-4cce-9e60-f519cb26fe07", updated_at: "v1", patch: { meaning: "修订" } };
const cards = [{ ...row, word: "テスト", meaning: "原文" }] as unknown as Card[];
const file = (changes: unknown[]) => JSON.stringify({format: "jpnote-revisions-1", scope: "owner", changes});
it("allows only own unchanged content versions, never SRS fields", () => {
  expect(revisions(file([row]), "owner", cards).ready[0]?.patch).toEqual(row.patch);
  expect(revisions(file([row]), "owner", []).skipped).toBe(1);
  expect(revisions(file([{...row, updated_at:"old"}]), "owner", cards).skipped).toBe(1);
  expect(() => revisions(file([row]), "other", cards)).toThrow();
  expect(() => revisions(file([row,row]), "owner", cards)).toThrow();
  expect(() => revisions(file([{...row,patch:{stage:6}}]), "owner", cards)).toThrow();
});
