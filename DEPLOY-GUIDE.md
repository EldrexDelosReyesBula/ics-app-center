# ICS App Center — Operator & Deployment Guide

Everything needed to run, deploy, and maintain the App Center. End-user guides
live in the app at `/docs`; this file is for the store operator only.

## Current state (completed 2026-12-14)

| Item | Value / status |
| :--- | :--- |
| Source repo | `github.com/EldrexDelosReyesBula/ics-app-center` |
| Production OnePass client | `op_live_client_admfrs64ir` — “ICS App Center (Production)”, active, `full_identity` |
| Production redirect URIs | `https://icsapp-center.web.app/{callback,onepass-silent-callback.html,install/callback}` and `https://icsapp-center.vercel.app/{same three}` |
| Local-dev OnePass client | sandbox test client in `.env.local` (localhost:3000/3001 callbacks registered on a sandbox client; production clients cannot register `http://localhost`) |
| Firebase project | `eldrex-9ab27` (Hosting site `icsapp-center`, App Hosting backend `icsapp-center`) |
| Docs | In-app Markdown at `content/docs/*.md`, rendered at `/docs/*` |

One pending OnePass action: the production app’s description/logo/homepage
update was **staged for administrator review (pending version 5)** via MCP.
Approve it in OnePass (Developer Console → app → Version History) so the live
listing shows the logo `https://ebula.neocities.org/onepass/app/ics-app-center-logo.png`
and homepage `https://icsapp-center.web.app`. Redirect URIs/scopes are unchanged.

## Environment files

- **`.env.local`** (gitignored, local dev): sandbox client, localhost site URL,
  Firebase web config, generated `APP_CENTER_WEBHOOK_SECRET`. Complete as-is.
- **`.env.example`** (committed template): production defaults
  (`NEXT_PUBLIC_ONEPASS_CLIENT_ID=op_live_client_admfrs64ir`,
  `NEXT_PUBLIC_SITE_URL=https://icsapp-center.web.app`).
- **Production host env** must define every variable from `.env.example`,
  notably the server-only secrets:
  - `FIREBASE_SERVICE_ACCOUNT_JSON` — Firebase console → Project settings →
    Service accounts → Generate new private key → paste single-line JSON.
    Without it, public browsing works but `/admin` writes and webhook
    storage return 503 by design. (`FIREBASE_SERVICE_ACCOUNT_PATH` is the
    local-dev alternative: a path to the JSON file on disk.)
  - Never put a client **secret** (`op_live_sec_…`) in
    `NEXT_PUBLIC_ONEPASS_CLIENT_ID` — that variable is public and ships in
    the browser bundle. The App Center is a PKCE public client and needs
    only its client **id** (`op_live_client_…`).
  - `APP_CENTER_WEBHOOK_SECRET` — copy from local `.env.local` (or generate a
    fresh 32-byte hex value) and keep the same value everywhere webhooks send.
  - `NEXT_PUBLIC_ONEPASS_CLIENT_ID=op_live_client_admfrs64ir`
  - `NEXT_PUBLIC_SITE_URL=https://icsapp-center.web.app` (or the Vercel domain)
  - `NEXT_PUBLIC_FIREBASE_*` — from `.env.local` (public web config).

Never commit `.env.local`, service-account JSON, or `.vscode/mcp.json`
(contains a live OnePass PAT; all three are gitignored).

## Deploy

### Option A — Firebase App Hosting (primary, matches registered URIs)

```bash
firebase login        # interactive — your browser click, once
# Enable Firestore first if prompted/project shows no database:
#   console.cloud.google.com → Firestore → Create database (production mode)
firebase deploy --only firestore:rules,firestore:indexes
firebase deploy --only apphosting
```

`apphosting.yaml` is committed. Bind secrets in the console
(App Hosting → backend → Settings → Environment variables / Secret Manager):
`FIREBASE_SERVICE_ACCOUNT_JSON`, `APP_CENTER_WEBHOOK_SECRET`, plus the
`NEXT_PUBLIC_*` values above. Note: App Hosting backends require the Blaze
plan on the Firebase project.

Optional starter categories (needs the service-account env in the same shell):

```bash
npm run seed
```

### Option B — Vercel

```bash
vercel login
vercel link           # project name: ics-app-center (produces the registered
                      # icsapp-center.vercel.app domain)
vercel env add NEXT_PUBLIC_ONEPASS_CLIENT_ID production   # op_live_client_admfrs64ir
vercel env add NEXT_PUBLIC_SITE_URL production            # https://icsapp-center.vercel.app
# …add all remaining vars from .env.example, incl. server secrets…
vercel --prod
```

The `icsapp-center.vercel.app` origin is already registered in OnePass, so
sign-in, silent SSO relay, install callbacks, and embedded consent work there
immediately after env vars are set. Connecting it to the GitHub repo
enables auto-deploys on push (`main` → production).

### Either way — verify

```bash
curl https://icsapp-center.web.app/api/health
# {"status":"ok",...,"onepassSignInConfigured":true,"firebaseConfigured":true}

curl https://icsapp-center.web.app/api/onepass/apps
# {"success":true,"count":N,...}

curl -i https://icsapp-center.web.app/api/admin/categories   # expect 401
```

Then in a browser: sign in with OnePass, open a listing, press **Connect**
(embedded consent sheet), confirm the app appears under **Connected apps**,
and (admin account) open `/admin` and create a test category.

## Local development

```bash
npm install
npm run dev     # uses .env.local (sandbox client, localhost callbacks)
npm run build && npm run start
```

Silent SSO note: `prompt=none` iframe probes need a same-site origin with
OnePass for the Lax session cookie. Cross-site localhost → Render falls back
to the normal sign-in button after ~3s (by design, no error loop). Embedded
consent similarly needs a OnePass session cookie or falls back to the
full-page consent button inside the modal.

## OnePass MCP (how the app was checked/registered)

`.vscode/mcp.json` configures the official `@icsnpc/onepass-mcp` stdio server
with a project PAT. Tools used for finalization: `list_registered_apps`,
`update_app_settings`, `register_new_app` (sandbox dev client),
`analyze_codebase_for_scopes` (detected Next.js + baseline scopes).
Keep the token out of git (already gitignored); rotate it in OnePass
Developer Settings → Access Tokens if it ever leaks. The API contract lives
at `/docs/developers/mcp` in OnePass Core.

## Troubleshooting (operator)

| Symptom | Fix |
| :--- | :--- |
| Sign-in button disabled | Host env missing `NEXT_PUBLIC_ONEPASS_CLIENT_ID` (use the production id), then redeploy. |
| `/admin` saves → 503 | `FIREBASE_SERVICE_ACCOUNT_JSON` missing/invalid in host env. |
| Reports fail | Firestore rules not deployed: `firebase deploy --only firestore:rules`. |
| Webhook → 503 | `APP_CENTER_WEBHOOK_SECRET` unset (or Admin SDK env missing for storage). |
| Connect redirect mismatch | Target app hasn’t registered `{host}/install/callback` in OnePass. |
| Embedded consent blank | Frame blocked or no same-site session cookie — modal’s full-page fallback is the intended path. |
| Catalog error on home | `ONEPASS_API_BASE_URL` unreachable; check OnePass `/api/health`, then retry. |

## Updating the logo

- Header/footer/OG mark: replace `public/ics-app-center-logo.png`, then run
  `node scripts/process-logo.mjs` (regenerates transparent trimmed `logo.png`).
- Favicon / PWA / apple icon: replace `public/icon.svg` (app-icon tile). The
  same script rasterizes it to `icon-512.png`, `icon-192.png`, and
  `apple-touch-icon.png`. Keep the SVG's embedded rasters small (≤768px,
  palette PNG) so the served SVG stays lean.

Commit, redeploy, then hard-refresh — favicons are cached aggressively.
