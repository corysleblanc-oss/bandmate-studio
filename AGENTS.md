<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The phone app lives in `expo/`; the root TanStack Start app is its backend and serves the app's browser build at every non-API address (`src/routes/index.tsx`, `src/routes/$.tsx`). Why: the phone has no other way to shared data, and iPhone owners use the app from the site's Home Screen icon.
- After any change under `expo/`, run `bun run export:phone-web` and commit `public/_expo`, `public/assets` and `src/lib/phone-web-shell.html`. Why: publishing ships that copy, not `expo/` itself, so a skipped export leaves the site on old screens.
- Phone code reads and writes data only through operations in `src/routes/api/public/`, called via `expo/lib/api.gen.ts`. Why: installed builds depend on that contract.
- Files (songs, click tracks, media) go straight from the phone to private storage through signed upload links the API hands out, under `<band id>/...`. Why: API bodies are capped at 1 MB and storage rules key on the band folder.
- Song analysis (key, tempo, click track) runs on the device in `expo/lib/analysis/`, pure TypeScript with `bun test` coverage. Why: no paid audio service.
- `react-native-audio-api` is imported only through `expo/lib/sound.ts`. Why: a build without it must not crash at launch.
- Track splitting runs outside the app in `modal/bandbase_splitter.py` (Demucs on the owner's Modal account). The backend starts it with signed storage links and learns the result at `/api/public/splits/callback`, signed with `BANDBASE_SPLIT_SECRET`; split limits are enforced in the database function `start_song_split`. Why: no GPU on the backend, and limits must hold whoever calls.
- Browser and Home Screen reminders use standard Web Push signed with a key derived from `WEB_PUSH_KEY` (`src/lib/web-push.server.ts`, worker `public/push-sw.js`), not Firebase. Why: the owner wants no extra account.
- Each member's reminders for an event are one waiting App Workflow run (`src/lib/workflows/event-reminder`), started by `lineUpReminders` wherever events, reminder settings, devices or membership change; never a polling schedule. Why: a schedule keeps the database awake and costs Cloud credits.
- A person can belong to several bands; the band they have open is their `band_members` row with the newest `selected_at`, resolved on the server by `bandIdFor` and changed by `switchBand`. Why: operations carry no band id, so every route must agree on one answer.
- Pages for people without an account (a band's tip page, `src/routes/tip.$slug.tsx`) are TanStack routes in the root app, not Expo screens, and read through a narrow `SECURITY DEFINER` database function (`public_tip_page`) with the publishable key. Why: fans must not load the whole app, and `bands` (invite codes) stays closed to visitors.
- Tips use Stripe Connect standard accounts with direct charges, called over plain `fetch` in `src/lib/stripe.server.ts` with the owner's `STRIPE_SECRET_KEY`; `band_payouts` and `band_tips` are written only by the server (`src/lib/payouts.server.ts`, `record_tip`). Why: the band, not BandBase, pays Stripe's fees and owns refunds, and a member must not be able to point payouts elsewhere.
- There is no Stripe webhook: a tip is logged when the fan returns to `/tip/<slug>?paid=<checkout id>`, and `catchUpTips` (Tip jar and Money screens, at most every ten minutes) lists the band's checkouts for any the return missed. Why: the owner saves one key and configures nothing in Stripe's dashboard.
