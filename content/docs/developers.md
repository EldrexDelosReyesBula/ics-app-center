# For developers

You publish in OnePass, not here. The App Center reads your public listing from OnePass and presents it — names, logos, descriptions, collaborators, and scopes are single-sourced from your Developer Console registration. There is no second upload and no App Center publish toggle to flip.

## Publish checklist

1. Register or update your app in the [OnePass Developer Console](https://onepass-gdbe.onrender.com/developer): name, description, HTTPS logo URL, homepage, privacy policy, and terms URLs.
2. Complete scope review/approval in OnePass if your scopes require admin approval. Declare only what you use — the listing shows every scope to users before they connect.
3. Get the app **admin-approved in OnePass** (publish toggle + administrator approval in App Governance / Version History). Only approved apps — official admin systems and verified apps — are shown in the App Center; pending, suspended, or revoked listings stay hidden until approval.
4. Verify your listing on the storefront home page — it should appear within the catalog cache window (about two minutes).

## Make Connect work: register the callback

Connect runs consent for your app and returns to this storefront. Register this redirect URI on your app in OnePass, alongside your own callback (for example `{your-app}/callback`):

```
{app-center-origin}/install/callback
```

Until it is registered, OnePass rejects the storefront’s authorization request with a redirect-URI mismatch and users see a clear “could not connect” message — your app stays safe, it just cannot be connected from the store yet.

> **One callback per purpose.** Register the App Center callback in addition to your own — do not replace your app’s callback. Users signing in directly through your app still return to you; users connecting from the store return to the store first, then land back on your listing. The registered origin also enables the embedded consent window (OnePass only frames consent for registered origins), so this one registration powers both flows.

## Scopes: declare deliberately

- Every declared scope is displayed in plain language on your listing and again on the OnePass consent screen. Sensitive scopes (email, student ID, operator access) are marked Sensitive.
- Prefer narrow scopes (`profile:name` over broad profile bundles) — listings with fewer, clearer permissions connect more confidently.
- `operator.access` should only be requested if designated operators truly run check-in/scanning tools for your app; the storefront surfaces a Tool operators badge for it.

## Visibility, categories, and badges

Your listing’s base visibility comes from OnePass. ICS admins may also assign your app to a storefront category; categorized listings inherit the category’s visibility (Everyone / Members only / Admins only) in the store. Admin-system marking, CardShell widget declarations, and operator roles come from your OnePass manifest and drive the corresponding badges — keep the manifest current in OnePass and the store follows.

- **Verified by ICS** = your account email is verified in OnePass. Keep your institutional email verified.
- **Featured** = chosen by admins in the App Center. You cannot self-feature; a strong listing (clear description, logo, privacy/terms links) is the best signal.
- **Hidden listings** are pulled from the public store by admins (the app itself keeps working for existing users).

## CardShell and operators

If your manifest declares CardShell widgets or operator roles/permissions in OnePass, the store shows matching badges and the detail page explains admin-system restrictions. Validation and approval of widgets stay in OnePass (CardShell validation service + admin approval) — the App Center only reflects their state.

## MCP and webhook events

AI agents and OnePass can notify the store when listing-relevant state changes. The receiver is deliberately tiny: it stores *event name + app ID + timestamp only* — never payload bodies, never personal data. Metadata changes still happen in OnePass (console, APIs, or the OnePass MCP server with your PAT); the store picks them up live from the public catalog.

```
POST {app-center-origin}/api/webhooks/onepass
X-AppCenter-Webhook-Secret: <shared secret configured by the store operator>

{ "event": "app.updated", "appId": "op_live_client_..." }

Accepted events: app.updated · app.published · app.suspended
                 app.created_via_mcp · app.secret_rotated_via_mcp
Responses: 202 stored · 401 bad secret · 503 not configured yet
```

## Your App Center listing (Developer Studio)

The OnePass catalog supplies the facts: name, description, logo, links, scopes, collaborators, and status. The App Center adds an optional **storefront layer** on top, and you own it at [/developer](/developer).

**Claiming.** Sign in with the OnePass account that owns the app. OnePass returns your apps (`GET /api/v1/apps`), so an app you own is claimed the first time you save — no approval step. If you are a collaborator or you took over maintenance, send a claim request from the same page; an App Center admin reviews it. A listing has exactly one owner at a time.

**What you can edit** (stored in the App Center's own Firestore, never in OnePass):

| Field | Rules |
| --- | --- |
| About this app | Markdown, up to 4,000 characters. Replaces the OnePass description on the listing when set. |
| Display logo override | Optional HTTPS image URL. The OnePass logo is untouched. |
| Screenshots | Up to 4. PNG, JPG, WebP, or SVG, 8 MB max each. |

Screenshots are decoded and re-encoded server-side: **WebP quality 83, max 1280 px**, and every piece of EXIF/GPS/XMP metadata is dropped by construction. SVG input is rasterized first, so no script or external reference survives. Files are stored on the App Center's own CDN — OnePass never accepts third-party uploads and never stores your app's media.

**What stays read-only** in the App Center: client ID, client secret, redirect URIs, declared scopes, app mode, status, official links, and team membership. Those live in the OnePass Developer Console and appear in the studio only for reference. The App Center cannot change them, and no App Center route ever writes an OAuth client.

**Listing insights.** Each listing shows visits over time, how many visits came from signed-in members, and unique signed-in members, broken down by month and year. Counters are deduplicated per visitor per day and store only SHA-256 identity hashes — no IP addresses, no user agents, no OnePass subjects. These numbers exist only in the App Center and are never published by the OnePass API.

**Privacy badge.** If your app has no `privacy_url` or `terms_url` in OnePass, the listing is still shown — it carries a **“Protected by OnePass Core Privacy”** badge that explains what the OnePass identity layer guarantees under RA 10173. It is not a substitute for your own policy: add both URLs in the Developer Console to clear the badge.

## Good listing rules

- HTTPS logo URL (the store falls back to a monogram tile for anything else).
- Plain description: who it is for, what it does, what data it touches. No HTML — text is rendered safely as-is.
- Working privacy policy and terms links; broken links get reported and reviewed.
- Request only the scopes you use today; expand later through OnePass scope review and users re-consent cleanly.

## Official OnePass badge for your own site

Render the live trust badge anywhere (it always reflects current OnePass status — Official ICS Tool, Verified by ICS, Pending, Suspended):

```html
<img src="https://onepass-gdbe.onrender.com/badges/{your_client_id}.svg?variant=inline" alt="OnePass trust badge" />
```

Variants: `compact` (170×24), `inline` (170×20), `card` (280×48, includes your app name).

## Agents and MCP

The official OnePass MCP server (`@icsnpc/onepass-mcp`) lets AI agents register apps, update redirect URIs/scopes, and diagnose errors with your PAT — see the [MCP server guide](/docs/mcp).

Questions about judgment calls (categories, featuring, hiding)? See [For admins](/docs/admin-guide).
