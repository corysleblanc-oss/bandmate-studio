import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { Day, LedgerEntry, LedgerTotals } from "@/lib/api-schemas/band";
import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { bandIdFor } from "@/lib/band.server";
import { ledgerTotals, monthRange } from "@/lib/ledger.server";
import { catchUpTips } from "@/lib/payouts.server";
import { stripeKey } from "@/lib/stripe.server";

const COLUMNS = "id, kind, amount_cents, category, note, entry_date, created_by";
const PAGE = 50;
// Tips are logged by BandBase itself, not by a member.
const TIP_JAR = "00000000-0000-0000-0000-000000000000";

export const Route = createFileRoute("/api/public/ledger")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getLedger",
        summary: "The band's balance, one month's money in and out, and a page of entries, newest first.",
        input: z.object({
          // The month the in and out totals cover, as the member's phone sees it: YYYY-MM.
          month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
          // How many entries the phone already has; the next page starts after them.
          offset: z.number().int().min(0).max(100000).optional(),
        }),
        output: LedgerTotals.extend({ entries: z.array(LedgerEntry), more: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const offset = input.offset ?? 0;
          const key = stripeKey();
          if (key && offset === 0) {
            // A tip whose fan closed the page before coming back is picked up here, so the balance is not short.
            try {
              const payouts = await supabase
                .from("band_payouts")
                .select("band_id, stripe_account_id, ready, checked_at, created_at")
                .eq("band_id", bandId)
                .maybeSingle();
              if (payouts.data?.ready) await catchUpTips(key, payouts.data);
            } catch (problem) {
              console.error("Could not check Stripe for tips", problem);
            }
          }
          const [totals, rows, members] = await Promise.all([
            ledgerTotals(supabase, bandId, monthRange(input.month)),
            supabase
              .from("band_ledger")
              .select(COLUMNS)
              .eq("band_id", bandId)
              .order("entry_date", { ascending: false })
              .order("created_at", { ascending: false })
              .order("id")
              .range(offset, offset + PAGE),
            supabase.from("band_members").select("user_id, display_name").eq("band_id", bandId),
          ]);
          if (rows.error) throw rows.error;
          if (members.error) throw members.error;
          const names = new Map(members.data.map((m) => [m.user_id, m.display_name]));
          return {
            ...totals,
            more: rows.data.length > PAGE,
            entries: rows.data.slice(0, PAGE).map((row) => ({
              id: row.id,
              kind: row.kind,
              amountCents: row.amount_cents,
              category: row.category,
              note: row.note,
              day: row.entry_date,
              addedBy: row.created_by === TIP_JAR ? "the tip jar" : (names.get(row.created_by) ?? "Former member"),
            })),
          };
        },
      }),
      apiPost({
        name: "addLedgerEntry",
        summary: "Logs money the band received or spent.",
        input: z.object({
          kind: z.enum(["income", "expense"]),
          amountCents: z.number().int().min(1).max(100_000_000),
          category: z.string().trim().min(1).max(40),
          note: z.string().trim().max(200).optional(),
          day: Day,
        }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const { data, error } = await supabase
            .from("band_ledger")
            .insert({
              band_id: bandId,
              kind: input.kind,
              amount_cents: input.amountCents,
              category: input.category,
              note: input.note ? input.note : null,
              entry_date: input.day,
              created_by: userId,
            })
            .select("id")
            .single();
          if (error) throw error;
          return { id: data.id };
        },
      }),
    ),
  },
});
