import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const fetchCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({ page: z.number().int().min(0).max(9999) })
      .strict()
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const { catalogPage } = await import("./catalog.server");
    return catalogPage(context.userId, data.page * 500);
  });
