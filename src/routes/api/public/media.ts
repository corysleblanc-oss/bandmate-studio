import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { MediaItem } from "@/lib/api-schemas/band";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { bandIdFor, safeFileName, signedUploadUrl, signedUrls } from "@/lib/band.server";

const COLUMNS = "id, kind, title, body, mime, file_path, created_at, created_by";

export const Route = createFileRoute("/api/public/media")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMedia",
        output: z.object({ items: z.array(MediaItem) }),
        handler: async ({ supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          const [items, members] = await Promise.all([
            supabase
              .from("media_items")
              .select(COLUMNS)
              .eq("band_id", bandId)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(500),
            supabase.from("band_members").select("user_id, display_name").eq("band_id", bandId),
          ]);
          if (items.error) throw items.error;
          if (members.error) throw members.error;
          const names = new Map(members.data.map((m) => [m.user_id, m.display_name]));
          const urls = await signedUrls(
            supabase,
            items.data.map((i) => i.file_path),
          );
          return {
            items: items.data.map((i) => ({
              id: i.id,
              kind: i.kind,
              title: i.title,
              body: i.body,
              mime: i.mime,
              url: i.file_path ? (urls.get(i.file_path) ?? null) : null,
              createdAt: new Date(i.created_at).toISOString(),
              addedBy: names.get(i.created_by) ?? "Former member",
            })),
          };
        },
      }),
      apiPost({
        name: "createMedia",
        input: z.object({
          kind: z.enum(["artwork", "video", "lyrics", "file"]),
          title: z.string().trim().min(1).max(120),
          body: z.string().max(20000).optional(),
          fileName: z.string().min(1).max(200).optional(),
          mime: z.string().max(100).optional(),
        }),
        output: z.object({ id: z.uuid(), uploadUrl: z.string().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const bandId = await bandIdFor(supabase, userId);
          if (input.kind === "lyrics" && !input.body?.trim()) throw apiError(400, "Lyrics need some words");
          if (input.kind !== "lyrics" && !input.fileName) throw apiError(400, "Choose a file to share");
          const id = crypto.randomUUID();
          const path = input.fileName ? `${bandId}/media/${id}/${safeFileName(input.fileName)}` : null;
          const uploadUrl = path ? await signedUploadUrl(supabase, path) : null;
          const { error } = await supabase.from("media_items").insert({
            id,
            band_id: bandId,
            kind: input.kind,
            title: input.title,
            body: input.body?.trim() ? input.body : null,
            file_path: path,
            mime: input.mime ?? null,
            created_by: userId,
          });
          if (error) throw error;
          return { id, uploadUrl };
        },
      }),
    ),
  },
});
