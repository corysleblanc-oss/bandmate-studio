import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v4";

import type { Database } from "@/integrations/supabase/types";

const Totals = z.object({ balance_cents: z.number(), month_in_cents: z.number(), month_out_cents: z.number() });

/** The first day of a YYYY-MM month and the first day of the month after it. */
export function monthRange(month: string): { from: string; to: string } {
  const [year = 0, index = 1] = month.split("-").map(Number);
  const next = index === 12 ? `${year + 1}-01` : `${year}-${String(index + 1).padStart(2, "0")}`;
  return { from: `${month}-01`, to: `${next}-01` };
}

// Added up in the database over every entry, so the balance does not depend on how many the phone has loaded.
export async function ledgerTotals(supabase: SupabaseClient<Database>, bandId: string, range: { from: string; to: string }) {
  const { data, error } = await supabase.rpc("ledger_totals", { _band: bandId, _from: range.from, _to: range.to });
  if (error) throw error;
  const totals = Totals.parse(data);
  return { balanceCents: totals.balance_cents, monthInCents: totals.month_in_cents, monthOutCents: totals.month_out_cents };
}
