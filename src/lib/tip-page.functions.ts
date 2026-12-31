import { createServerFn } from "@tanstack/react-start";
import { z } from "zod/v4";

import { publicTipPage } from "./tip-page.server";

// Any string may arrive in the address; one that names no page answers null and the page shows not-found.
export const getPublicTipPage = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ slug: z.string().max(100) }).parse(data))
  .handler(async ({ data }) => publicTipPage(data.slug));
