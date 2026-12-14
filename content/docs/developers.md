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
