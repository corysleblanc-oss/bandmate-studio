import { createFileRoute } from "@tanstack/react-router";

import { phoneWebPage } from "@/lib/phone-web.server";

// Every address that is not the API or a file opens the phone app's browser build, which shows the screen
// for that address (or its own not-found screen).
export const Route = createFileRoute("/$")({
  server: {
    handlers: {
      GET: ({ params, request }) => phoneWebPage(params._splat ?? "", request.url),
    },
  },
});
