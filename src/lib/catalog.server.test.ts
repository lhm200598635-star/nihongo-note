import { expect, it, vi } from "vitest";
const { download, from, upload } = vi.hoisted(() => ({
  download: vi.fn(),
  from: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { storage: { from: () => ({ download, upload }) }, from },
}));
import { catalogPage } from "./catalog.server";
import { webcrypto } from "node:crypto";
it("a reader cannot initialize the publisher or redirect reads to another account", async () => {
  vi.stubGlobal("crypto", webcrypto);
  try {
    download
      .mockResolvedValueOnce({ data: null })
      .mockResolvedValueOnce({ data: { text: async () => "untrusted" } });
    await expect(catalogPage("reader", 0)).rejects.toThrow("共享词库");
    await expect(catalogPage("reader", 0)).rejects.toThrow("共享词库");
    expect(upload).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
