import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPut } from "@/lib/api-route";
import { lineUpReminders } from "@/lib/push-reminders.server";
import { isTimeZone } from "@/lib/reminder-times";
import { isPushEndpoint, pushKeys, sendPush } from "@/lib/web-push.server";

const Endpoint = z.string().max(1000);

// Reminders for the browser and Home Screen version: which devices a member gets them on.
export const Route = createFileRoute("/api/public/push")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getPushSetup",
        // endpoint is this device's notification address, when the browser already has one.
        input: z.object({ endpoint: Endpoint.optional() }),
        output: z.object({
          // The key a browser subscribes with; null while reminders are not switched on for BandBase.
          publicKey: z.string().nullable(),
          // Whether this device is saved for the caller.
          saved: z.boolean(),
        }),
        handler: async ({ input, supabase, userId }) => {
          const keys = await pushKeys();
          let saved = false;
          if (input.endpoint) {
            const found = await supabase.from("push_subscriptions").select("id").eq("user_id", userId).eq("endpoint", input.endpoint).limit(1);
            if (found.error) throw found.error;
            saved = found.data.length > 0;
          }
          return { publicKey: keys?.publicKey ?? null, saved };
        },
      }),
      apiPut({
        name: "savePushDevice",
        input: z.object({
          endpoint: Endpoint,
          p256dh: z.string().min(20).max(200),
          auth: z.string().min(8).max(100),
          // The device's time zone, such as America/Halifax: reminder times are read in it.
          timeZone: z.string().min(1).max(64),
        }),
        // delivered says whether the "reminders are on" notification reached the device's push service.
        output: z.object({ delivered: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          if (!isPushEndpoint(input.endpoint)) throw apiError(400, "This browser's notifications aren't supported");
          if (!isTimeZone(input.timeZone)) throw apiError(400, "Unknown time zone");
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          // A device belongs to whoever turned reminders on last, so a shared phone never gets someone else's.
          const saved = await supabaseAdmin
            .from("push_subscriptions")
            .upsert(
              { user_id: userId, endpoint: input.endpoint, p256dh: input.p256dh, auth: input.auth, time_zone: input.timeZone, updated_at: new Date().toISOString() },
              { onConflict: "endpoint" },
            );
          if (saved.error) throw saved.error;
          const result = await sendPush(input, {
            title: "Reminders are on",
            body: "BandBase will remind you about practices and shows on this device.",
            url: "/",
            tag: "reminders-on",
          });
          // Reminders cover every band the member is in, not only the one open now.
          const mine = await supabase.from("band_members").select("band_id").eq("user_id", userId);
          await Promise.all((mine.data ?? []).map((m) => lineUpReminders({ bandId: m.band_id, userId })));
          return { delivered: result === "sent" };
        },
      }),
      apiDelete({
        name: "removePushDevice",
        input: z.object({ endpoint: Endpoint }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.from("push_subscriptions").delete().eq("user_id", userId).eq("endpoint", input.endpoint);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
