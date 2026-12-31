import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { TipLink, TipPage, TipPageInput } from "@/lib/api-schemas/tip-page";
import { apiError, apiGet, apiHandlers, apiPut } from "@/lib/api-route";
import { bandIdFor } from "@/lib/band.server";

const COLUMNS = "slug, thank_you, amounts_cents, links";
const Links = z.array(TipLink).catch([]);

type Row = { slug: string; thank_you: string | null; amounts_cents: number[]; links: unknown };
// The published site's address; the request's own host is the phone-only backend address, which shows a browser no page.
const pageUrl = (request: Request, slug: string) =>
  `${(process.env["LOVABLE_SITE_URL"]?.trim() || new URL(request.url).origin).replace(/\/+$/, "")}/tip/${slug}`;

const toPage = (row: Row, request: Request) => ({
  slug: row.slug,
  url: pageUrl(request, row.slug),
  thankYou: row.thank_you,
  amountsCents: row.amounts_cents,
  links: Links.parse(row.links),
});

export const Route = createFileRoute("/api/public/tip-page")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTipPage",
        summary: "The open band's tip page details, or null before the band has set one up.",
        output: z.object({ page: TipPage.nullable() }),
        handler: async ({ supabase, userId, request }) => {
          const bandId = await bandIdFor(supabase, userId);
          const { data, error } = await supabase.from("band_tip_pages").select(COLUMNS).eq("band_id", bandId).maybeSingle();
          if (error) throw error;
          return { page: data ? toPage(data, request) : null };
        },
      }),
      apiPut({
        name: "saveTipPage",
        summary: "Saves the open band's tip page details; any member can.",
        input: TipPageInput,
        output: TipPage,
        handler: async ({ input, supabase, userId, request }) => {
          const bandId = await bandIdFor(supabase, userId);
          const { data, error } = await supabase
            .from("band_tip_pages")
            .upsert(
              {
                band_id: bandId,
                slug: input.slug,
                thank_you: input.thankYou ? input.thankYou : null,
                amounts_cents: input.amountsCents,
                links: input.links,
                updated_by: userId,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "band_id" },
            )
            .select(COLUMNS)
            .single();
          // Another band already has this link name.
          if (error?.code === "23505") throw apiError(409, "That link name is taken");
          if (error) throw error;
          return toPage(data, request);
        },
      }),
    ),
  },
});
