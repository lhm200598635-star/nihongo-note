import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Route } from "@/routes/settings";

vi.mock("@/lib/auth", () => ({ useAuth: () => ({ session: null, ready: true }) }));
vi.mock("@/lib/api-keys.functions", () => ({ createApiKey: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: "a",
}));

it("requires nonblank import text and leaves file selection enabled", () => {
  const Page = Route.options.component;
  if (!Page) throw new Error("Missing settings page");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Page />
    </QueryClientProvider>,
  );
  const button = screen.getByRole("button", { name: "导入文本" });
  const input = screen.getByRole("textbox");
  expect(button).toBeDisabled();
  expect(screen.getByText("选择 JSON 文件")).toBeEnabled();
  fireEvent.change(input, { target: { value: "水|みず|水" } });
  expect(button).toBeEnabled();
  fireEvent.change(input, { target: { value: "   " } });
  expect(button).toBeDisabled();
});
