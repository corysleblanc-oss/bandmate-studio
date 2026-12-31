import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { bandIdFor } from "@/lib/band.server";
import { adminDb, catchUpTips, payoutSetupLink, refreshPayouts, siteUrl } from "@/lib/payouts.server";
import { StripeError, stripeKey } from "@/lib/stripe.server";
import { payoutStatus } from "@/lib/tips";

export const Route = createFileRoute("/api/public/payouts")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getPayouts",
        summary: "Whether the open band can take tips: unavailable, none, pending or ready.",
        output: z.object({ status: z.enum(["unavailable", "none", "pending", "ready"]) }),
        handler: async ({ supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const key = stripeKey();
          const { data, error } = await supabase
            .from("band_payouts")
            .select("band_id, stripe_account_id, ready, checked_at, created_at")
            .eq("band_id", bandId)
            .maybeSingle();
          if (error) throw error;
          if (!key || !data) return { status: payoutStatus(key !== null, data) };
          let ready = data.ready;
          try {
            // A band still in setup may have just finished it on Stripe's page.
            if (!ready) ready = await refreshPayouts(await adminDb(), key, bandId, data.stripe_account_id);
            else await catchUpTips(key, data);
          } catch (problem) {
            // Stripe being unreachable must not blank the screen; the saved answer stands.
            console.error("Could not check payouts with Stripe", problem);
          }
          return { status: payoutStatus(true, { ready }) };
        },
      }),
      apiPost({
        name: "startPayoutSetup",
        summary: "A Stripe-hosted page where a member sets up, or finishes setting up, the open band's payouts.",
        output: z.object({ url: z.string() }),
        handler: async ({ supabase, userId, request }) => {
          const bandId = await bandIdFor(supabase, userId);
          const key = stripeKey();
          if (!key) throw apiError(409, "Payouts are not switched on yet");
          const band = await supabase.from("bands").select("id, name").eq("id", bandId).single();
          if (band.error) throw band.error;
          try {
            return { url: await payoutSetupLink(await adminDb(), key, band.data, userId, siteUrl(request)) };
          } catch (problem) {
            if (problem instanceof StripeError) throw apiError(502, "Stripe could not start setup");
            throw problem;
          }
        },
      }),
    ),
  },
});
