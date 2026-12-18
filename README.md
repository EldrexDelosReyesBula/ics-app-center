# ICS App Center

The standalone marketplace for the ICS ecosystem. A Google Play-style storefront
for OnePass tools: live listings from OnePass, verified-developer badges,
declared permissions shown before connecting, silent SSO, an install-like
connect flow, developer-claimed storefront listings with screenshots and
listing insights, and an admin console for categories, featured apps, claims,
and reports.

This is a **separate Next.js application** with its **own Firebase Firestore**
database (`eldrex-9ab27`). It never queries the OnePass Postgres database and
never hardcodes app listings — everything comes from OnePass public APIs at
runtime. `onepass-core` is used as design/architecture reference only and is
not modified by this project.

## Stack

| Layer | Choice |
| :--- | :--- |
| Framework | Next.js 14.2 (App Router), React 18, TypeScript |
| Styling | Tailwind CSS 3.4 + shadcn/ui (Lyra style), ICS Crimson `#8c1d27` |
| Icons | Phosphor Duotone via `@phosphor-icons/react` (single `<Icon>` wrapper) |
| Fonts | Space Grotesk (display) + Inter (body) via `next/font` |
| Data | OnePass public APIs (server proxy + SWR), Firestore realtime subscriptions |
| Auth | OnePass OAuth 2.0 + PKCE via `@icsnpc/onepass-members` (silent SSO iframe) |
| App database | Firebase Firestore (categories, featured, overrides, app_listings, claim_requests, analytics, reports, installs) |
| Deployment | Vercel (`vercel.json`) or Firebase App Hosting (`apphosting.yaml`) |

## Quickstart

```bash
npm install
cp .env.example .env.local   # then fill in values (see below)
npm run dev                  # http://localhost:3000
```

Local dev defaults to the production OnePass catalog
(`https://onepass-gdbe.onrender.com`) for listings, so the storefront works
immediately. For a local OnePass (XAMPP), set
`NEXT_PUBLIC_ONEPASS_BASE_URL=http://localhost:8000` and
`ONEPASS_API_BASE_URL=http://localhost:8000` in `.env.local`.

Build checks:

```bash
npm run build
npm run lint
npm run typecheck
```

## OnePass setup (one-time, in the OnePass Developer Console)

1. **Register the App Center itself** as an OAuth application
   (e.g. name “ICS App Center”, mode: Full Identity) and put its client ID in
   `NEXT_PUBLIC_ONEPASS_CLIENT_ID`. Scopes: `openid profile email`.
2. **Register these redirect URIs on the App Center client** (one per origin
   you deploy to):
   - `{origin}/callback` — App Center sign-in return
   - `{origin}/onepass-silent-callback.html` — silent SSO relay page
     (the file is served from `public/`; do not edit it)
3. **For the Connect flow on each catalog app**, the app owner must add
   `{your-app-center-origin}/install/callback` to that app’s redirect URIs in
   OnePass. Until then, OnePass shows a redirect-URI error on consent and
   nothing connects — the callback page explains this to the user.
4. **Silent SSO note:** `prompt=none` iframe probes need the App Center
   origin to be same-site with OnePass for the Lax session cookie to ride
   along (e.g. both under your organization domain). Cross-site deployments
   (e.g. `*.vercel.app` → Render) degrade gracefully to the normal
   “Sign in with OnePass” button — never to an error loop.

Publish toggle: developers publish apps from the OnePass Developer Console
(`is_published` / admin approval). Published + active apps appear here
automatically via `GET /api/v1/public/apps`. There is no second publish step
in the App Center.

## Firebase setup (one-time)

Project: `eldrex-9ab27` (Hosting site: `icsapp-center`).

1. Enable **Firestore Database** in the Firebase console.
2. Deploy rules + indexes from this folder (Firebase CLI is installed
   globally on the dev machine):

   ```bash
   firebase login
   firebase deploy --only firestore:rules,firestore:indexes
   ```

   Rules summary: categories/featured/overrides/app_listings are public-read
   and browser-write-denied; reports are create-only and validated; installs
   hold hashes only; listing ownership, claim requests, and analytics are
   server-only. See `firestore.rules`.
3. Restrict the web API key in Google Cloud Console (HTTP referrers:
   your production domain + `localhost`) — the web config values in
   `.env.local` are public identifiers, protected by rules, not secrets.
4. **Admin writes** need the server-side Admin SDK: generate a service
   account key (Project settings → Service accounts → Generate new private
   key) and set `FIREBASE_SERVICE_ACCOUNT_JSON` (single-line JSON) in the
   deployment env. The same credential powers `/api/developer/*` (listing
   claims, saves, screenshot storage) and the listing counters. Without it,
   those routes return an honest 503 and the UI shows setup steps; the
   storefront keeps working.
5. Optional starter categories:

   ```bash
   # with FIREBASE_SERVICE_ACCOUNT_JSON set in this shell
   npm run seed
   ```

## Environment variables

See `.env.example` for the full annotated list.

| Variable | Where | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_ONEPASS_BASE_URL` | both | OnePass origin (default production Render URL) |
| `ONEPASS_API_BASE_URL` | server | Server-side catalog/userinfo calls |
| `NEXT_PUBLIC_ONEPASS_CLIENT_ID` | both | App Center’s own OnePass client_id (enables sign-in) |
| `NEXT_PUBLIC_ONEPASS_SCOPES` | both | Scopes for the App Center session |
| `NEXT_PUBLIC_FIREBASE_*` | both | Firebase web config (`eldrex-9ab27`) |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | server only | Admin SDK credential for `/api/admin/*`, `/api/developer/*`, listings, analytics |
| `FIREBASE_STORAGE_BUCKET` | server only | Screenshot storage (falls back to the public bucket id) |
| `APP_CENTER_NEOCITIES_API_KEY` / `APP_CENTER_NEOCITIES_SITE` | server only | Optional screenshot CDN (`icsappcenter.neocities.org`); when the key is unset, media stays in Firebase Storage. Prefixed so a shell-level `NEOCITIES_*` for another site cannot redirect uploads |
| `APP_CENTER_WEBHOOK_SECRET` | server only | Shared secret for `POST /api/webhooks/onepass` |
| `ONEPASS_ADMIN_USER_HASHES` | server only | Fallback admin allowlist (SHA-256 of OnePass `sub`) |
| `NEXT_PUBLIC_SITE_URL` | both | Public origin for sitemap/metadata |

## Routes

| Route | What it is |
| :--- | :--- |
| `/` | Storefront: search, category + visibility filters, featured stack, verified/recent rails, app grid |
| `/apps/[client_id]` | App detail: developer + verified badge, collaborators, scopes, screenshots, about copy, listing insights, privacy fallback, report |
| `/developer` | Developer Studio: claim a listing you own in OnePass, edit storefront copy, read-only identity panel |
| `/onepass` | OnePass Core listing: what it is, who builds it, capability overview, rating |
| `/installed` | Legacy redirect → OnePass Connected Apps (consent management lives in OnePass) |
| `/docs` (+ guides) | In-app documentation: getting started, connecting apps, developers, admins, deployment, security, FAQ |
| `/admin` | Admin console: categories CRUD, featured apps, per-app overrides, listing claims, report queue |
| `/callback` | App Center sign-in OAuth callback |
| `/install/callback` | Per-app Connect callback (exchange → revoke → hashed install record) |
| `/privacy`, `/terms` | Privacy Policy and Terms of use |
| `/api/health` | Liveness + configuration flags |
| `/api/onepass/apps` | Cached proxy of the OnePass public catalog (honest 502 when down) |
| `/api/admin/*` | Category/featured/override/report administration (OnePass admin token verified server-side) |
| `/api/admin/claims` | Listing claim queue (`POST /api/admin/claims/[id]` approves or rejects) |
| `/api/developer/apps` | The caller's own apps from `GET /api/v1/apps`, with listing + claim state |
| `/api/developer/claim` | Claim by OnePass ownership, or queue a request for collaborators |
| `/api/developer/listing` | Save storefront copy: about, logo override, up to 4 screenshots |
| `/api/developer/screenshots` | Upload → WebP quality 83, max 1280px, metadata stripped |
| `/api/media/listing/*` | Streams App Center-hosted screenshots (immutable, `noindex`) |
| `/api/apps/[client_id]/view` | Records one listing visit (deduped per visitor per day) |
| `/api/apps/[client_id]/analytics` | Public listing counters (totals, 12 months, yearly) |
| `/api/webhooks/onepass` | MCP/agent + OnePass event receiver (`X-AppCenter-Webhook-Secret`) |

## How the flows work

- **Catalog:** server proxy fetches `GET /api/v1/public/apps` (fallback:
  `/api/v1/directory/apps`), normalizes both shapes to one `PublicApp`
  type, caches 120s at the edge. Firestore curation (categories, featured,
  overrides) merges client-side in `src/lib/store.ts`. Visibility is
  enforced in the UI; OnePass re-enforces it on every API call.
- **Sign-in:** `@icsnpc/onepass-members` SDK — tokens in memory only,
  never persisted. Fresh loads restore silently (`prompt=none` iframe
  same-site; one loop-guarded top-level `prompt=none` round-trip for
  returning users cross-site), and the session is re-validated on
  return-to-tab plus every 5 minutes while visible. It ends only on
  positive OnePass evidence (revoked token, `login_required`, account
  switch, suspension) — never on expiry, timeouts, or network errors.
  Identity changes erase the old account's device list and remount
  account-keyed UI; an explicit App Center sign-out sticks in this
  browser until manual sign-in. `consent_required` surfaces a
  “Continue sign-in” prompt instead of looping. See
  `content/docs/security.md` § Session lifecycle.
- **Connect (install):** PKCE redirect using the **target app’s** client_id
  and declared scopes, returning to `/install/callback`. The code is
  exchanged once, identity read, token revoked immediately, and a hashed
  install record (`${sha256(sub)}_${appId}`) written to Firestore. The App
  Center never stores third-party tokens.
- **Developer Studio (listing claims):** a signed-in developer loads
  `GET /api/v1/apps` with their own bearer token, which only ever returns
  apps they own. An owned app is claimed on the first save; anyone else
  files a claim request that an App Center admin resolves in `/admin`
  (Listing claims). Ownership is stored as a SHA-256 `sub` hash in
  `app_listing_owners` (server-only reads). Storefront copy lives in
  `app_listings` and is merged into the catalog in `src/lib/store.ts`.
  OnePass OAuth clients, secrets, scopes, redirect URIs, teams, and
  official links are never written by this app.
- **Screenshots:** uploaded images are decoded and re-encoded with `sharp`
  (WebP quality 83, max 1280px inside) so EXIF/GPS/XMP cannot survive; SVGs
  are rasterized. Files go to Neocities when configured, otherwise Firebase
  Storage streamed through `/api/media/listing/*`.
- **Listing analytics:** `POST /api/apps/[id]/view` writes one counter per
  visitor per day (SHA-256 identity hash, or a per-day salted guest
  fingerprint kept only in a 45-day TTL dedupe doc) and increments
  month/year buckets in `app_analytics`. Read back publicly by
  `GET /api/apps/[id]/analytics`; shown only on the App Center listing.
- **Reports:** create-only Firestore writes (strict rules validation),
  reviewed in `/admin`. Reporter identity is a hash or `null`.
- **MCP / agents:** `POST /api/webhooks/onepass` accepts allowlisted events
  (`app.updated`, …) with a shared-secret header and stores only
  event + appId + timestamp in `webhook_events`. Metadata itself stays in
  OnePass — agents update apps there, and this store reflects it live.

## Deployment

**Vercel:** import the folder, set the env vars from `.env.example`
(server secrets included), deploy. `vercel.json` pins the Singapore region.

**Firebase App Hosting:** `apphosting.yaml` is committed; add the
`NEXT_PUBLIC_FIREBASE_*` values and bind
`FIREBASE_SERVICE_ACCOUNT_JSON` / `APP_CENTER_WEBHOOK_SECRET` as secrets in
the console, then deploy the `icsapp-center` backend.

Either way, register the production origin’s `/callback`,
`/onepass-silent-callback.html`, and (per app) `/install/callback` redirect
URIs in OnePass, and set `NEXT_PUBLIC_SITE_URL` to the production origin.

## Project structure

```
src/
  app/            routes, layouts, API handlers
  components/
    ui/           shadcn Lyra primitives (button, card, badge, input, dialog…)
    lyra/         <Icon> wrapper (Phosphor Duotone only)
    layout/       header (account menu, theme toggle) + footer
    providers/    theme, OnePass auth session, toasts, SWR
    store/        app card, featured stack, scope list, install button, report dialog
  hooks/          use-apps (catalog), use-store-data (merge + visibility), use-installed
  lib/            env, onepass (server + browser SDK wrapper), firebase,
                  firestore, store merge logic, scopes, types, utils
public/           onePass silent-callback relay (do not edit), icon.svg
scripts/          seed-categories.mjs (starter categories via Admin SDK)
firestore.rules / firestore.indexes.json / firebase.json / apphosting.yaml
```

Design tokens live in `src/app/globals.css` (CSS variables) and
`tailwind.config.ts`: ICS Crimson `#8c1d27`, Zinc-950 dark surfaces,
`rounded-xl`, Space Grotesk/Inter, spring easing
`cubic-bezier(0.34, 1.56, 0.64, 1)`, 1px borders, skeleton shimmer, and
reduced-motion overrides throughout.
