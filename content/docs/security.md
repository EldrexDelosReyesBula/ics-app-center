# Security & privacy

The App Center is designed so that the things it must never hold — passwords, student records, third-party tokens — cannot enter it in the first place. This page is the exact data map: where each thing lives, and how it is protected. The short public version is the [Privacy Policy](/privacy).

## Data map

| Data | Lives in | Notes |
| --- | --- | --- |
| Apps: name, logo, description, scopes, visibility, developer display name, collaborators | OnePass (read live via public API) | Never copied into Firestore. Cache: ~2 minutes at the edge. |
| Identity, consent, connected-apps state | OnePass | The App Center only starts OAuth flows; OnePass decides and records. The Connected apps panel reads it live per visit. |
| Categories, featured pins, listing overrides | Firestore: `categories`, `featured_apps`, `app_overrides` | Public metadata only. Public-read; writes only via verified admin API (Admin SDK). |
| Reports | Firestore: `reports` | Create-only from browsers, strictly validated. Reporter = SHA-256 hash or null. |
| Install records | Firestore: `installs` | Doc id = `{sha256(sub)}_{appId}`. Contents: hash, public app ID, timestamps. No PII. |
| Webhook receipts | Firestore: `webhook_events` | Event name + app ID + timestamp + field names only. Bodies are never stored. |
| App Center session tokens | Browser memory only (SDK) | Used for sign-in/admin calls; revoked on sign-out. Never persisted to storage, never sent to Firestore. A reload re-derives the session from OnePass (silent probe) instead of stored tokens. |
| Per-app Connect token | Browser memory, seconds | Exchanged once to confirm consent, then revoked immediately and discarded. |
| Theme + this-device connected list | Browser localStorage | This device only. The list is partitioned per account (keyed by hashed ID; signed-out connects use an anonymous bucket merged on next sign-in) and the account bucket is erased when that session ends. Clear site data to erase everything. |
| Session markers (no identity data) | Browser localStorage | A returning-user boolean, a silent-probe timestamp/outcome, an explicit-sign-out flag, and a random per-session sync ID for cross-tab sign-out. No names, emails, subjects, or tokens. |

## Hashing, not holding

Whenever the store needs to remember *whose* record something is (installs, report attribution, admin audit fields), it stores `SHA-256(OnePass sub)` — a one-way 64-hex-character digest. The raw subject ID, email, name, and student number are never written to Firestore. Hashes let the store sync your connected state and attribute reports without becoming an identity database.

## Authentication model

- No local passwords, no Firebase Auth users. All sign-in is OnePass OAuth 2.0 + PKCE (RFC 7636) via the official members SDK, including silent `prompt=none` restoration with a same-origin relay page.
- State and PKCE verifiers are checked on exchange; authorization codes are single-use and exchanged immediately — including codes delivered by the embedded-consent postMessage bridge.
- Admin operations verify the bearer token server-side against OnePass `/oauth/userinfo` and require the admin role (or a server-side hash allowlist) before any Admin SDK write.
- Sign-out revokes the App Center token server-side. Revoking an app connection (in the Connected apps panel or OnePass) invalidates consent and tokens in OnePass immediately.

## Session lifecycle: no auto-logout, but OnePass leads

- **Sessions never end on a timer.** Access-token expiry is renewed silently with the rotating refresh token. Network failures, timeouts, rate limits, and OnePass 5xx responses are treated as "unknown — keep the session": the UI stays signed in, and privileged calls still fail closed because each one is re-verified server-side. A slow OnePass at load can delay the header, never fake a sign-out.
- **The session ends only on positive OnePass evidence:** the token is revoked (userinfo 401 + refresh rejected — this is what sign-out-everywhere and connected-app sign-outs do), a `prompt=none` probe answers `login_required`, a probe answers with a different account, or the account is suspended. Ending also revokes the local token server-side where it is still valid, drops pending connect state, erases the old account's this-device list, and remounts account-keyed UI (review/report drafts, connected apps) so nothing crosses accounts.
- **Checks run on return, not on a clock:** returning to the tab (focus / visible / browser-back-forward restore / back online, throttled to once a minute) plus one light token check every five minutes while the tab is visible. Nothing runs while the tab is hidden.
- **Fresh loads:** same-site deployments restore in a hidden `prompt=none` frame. Cross-site production deployments use a single top-level `prompt=none` round-trip for returning-user browsers only (loop-guarded by a one-minute probe cooldown; first-time visitors are never redirected). Tokens are memory-only, so no refresh token ever sits in browser storage.
- **Known cross-site limit:** detecting a *this-device* OnePass sign-out or account switch while a cross-site tab stays open needs OnePass web-session visibility that a cross-origin page cannot have (no OIDC `check_session_iframe` is published, and the Lax session cookie cannot enter a cross-site frame). Those endings are caught on the next fresh load; revoking sign-outs are caught by token validation anywhere. Closing this gap fully is a OnePass-side change (publish `check_session_iframe` / `end_session_endpoint`), tracked as a follow-up — the App Center degrades to "still signed in until reload", never to a wrong-account write, because server calls re-verify the token's owner on every request.
- **Explicit App Center sign-out sticks:** it revokes the token everywhere in this browser (all tabs sync sign-out via a random session ID — no identity data) and suppresses silent restore until the user clicks Sign in again. OnePass-initiated endings do not set that suppression, so signing back in on OnePass resumes the session here on its own.

## Embedded consent security

- OnePass only frames consent for registered parent origins (the target app’s registered redirect-URI origins, plus any explicitly configured allowed origins) and aborts otherwise — an unregistered site can never frame the consent screen or receive a code.
- The bridge message is accepted only from the OnePass origin (or this origin for the relay pattern), and the code is bound to this browser’s PKCE verifier at exchange time.
- Framing headers on OnePass are scoped to the single validated parent origin for embed requests; interactive login/consent pages keep deny-by-default framing everywhere else.

## Firestore rules model

- `categories` / `featured_apps` / `app_overrides` — public read, browser writes denied. Admin SDK (server-verified) is the only writer.
- `reports` — browser create-only with exact-key and size validation (reason ≤ 80 chars, details 10–2000 chars, status must start open, hash must be 64 hex chars when present). No browser reads.
- `installs` — writes must match the `{hash}_{appId}` doc-id pattern and exact field set; userHash/appId are immutable after creation.
- `webhook_events` — deny-all for clients (Admin SDK only). Everything else denied by default.

> **Enable App Check in production.** Because the store has no Firebase Auth identity, install reads rely on the hash capability model (documents contain no personal data by design). For defense in depth, enable Firebase App Check on the web app and enforce it for Firestore in the console.

## Browser and transport hardening

- Strict CSP: scripts/styles self-only, images from HTTPS developer hosts only, connect-src limited to OnePass + Firebase endpoints, frame-src limited to OnePass (embedded consent + silent SSO) + self.
- `X-Content-Type-Options: nosniff`, strict referrer policy, no camera/microphone/geolocation permissions, no powered-by header.
- All listing text is rendered as React text (auto-escaped). No raw HTML from developers is ever injected. Only https (or http for homepage links) URLs render as links/images; anything else degrades to safe fallbacks.
- Webhook endpoint compares secrets in constant time and stores no payload bodies.

## RA 10173 notes

Consistent with the Data Privacy Act of 2012 principles OnePass follows: data minimization (public metadata + hashes only), stated purpose (storefront presentation, connection memory, abuse reporting), and data-subject rights exercised through OnePass (access, correction, export, erasure). Revoking in Connected Apps ends consent; forgetting a connection on its app page here deletes the hashed install record. See the [Privacy Policy](/privacy) for the public-facing version.
