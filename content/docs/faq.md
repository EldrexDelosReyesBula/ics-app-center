# FAQ

Short answers to the questions we hear most. For the long versions, follow the guide links at the end of each topic page.

## Do I need an account to browse the App Center?

No. Everyone-listed apps are fully browsable signed out. Sign-in only unlocks member-only and admin-only listings, personalized Connected state, and attributed reports.

## Is the App Center a separate database from OnePass?

Yes. It has its own Firebase Firestore holding only storefront curation (categories, featured, overrides), reports, and hashed install records. App listings, identities, and consent live in OnePass and are read live — the store never queries the OnePass database.

## What does “Connect” actually do?

It opens OnePass consent in a window inside the App Center (dialog on desktop, bottom-sheet on mobile; full-page fallback available). You approve scopes on OnePass, the code is exchanged once to confirm success, the temporary token is revoked immediately, and the store remembers the connection with a hashed ID. See [Connecting apps](/docs/connecting-apps).

## Where do I manage or revoke a connected app?

In **Connected apps** in the header (or account menu) — it lists your live OnePass authorizations with granted permissions and one-click revoke. Pause, data-deletion requests, and other deep controls remain in OnePass Connected Apps. The old `/installed` address forwards to the panel.

## Why can't I connect an admin system app?

Admin systems and admin-only categories are restricted to ICS admin OnePass accounts. If you are an admin, sign in with your admin account and Connect will enable.

## I'm a developer. Why doesn't my published app show up?

Check, in order: the app is published/admin-approved and active in OnePass; its logo URL is HTTPS-reachable; and give the catalog cache about two minutes. If it is marked hidden in the store, an admin hid the listing (the app itself still works).

## Connect fails with a redirect URI error. What now?

Your app must register `{app-center-origin}/install/callback` as a redirect URI in the OnePass Developer Console. Until then OnePass rejects the storefront flow and nothing is connected. Details in [For developers](/docs/developers).

## The embedded consent window stays blank. What do I do?

Some browsers block framing or the sign-in cookie cannot ride the frame cross-site. Use **Full-page consent** in the modal footer — it is the same OnePass consent in its own tab, and the App Center still finishes the connection when you return.

## What does “Verified by ICS” guarantee?

That the developer account's institutional email is verified in OnePass. It is not a security audit of the app's code — always read the declared permissions on the listing and consent screen.

## Can I submit an app listing directly in the App Center?

No — listings are single-sourced from OnePass. Publish from the OnePass Developer Console and the storefront picks it up automatically via the public catalog.

## How do reports stay anonymous?

Reports store app ID, reason, details, and timestamps. When signed in, attribution is a SHA-256 hash of your OnePass subject ID — never your name, email, or student number — and reporter identity is never displayed, even to admins.

## Silent sign-in didn't restore my session. Is something broken?

Usually not. Cross-site deployments cannot send the Lax session cookie into the silent iframe, so the store correctly falls back to the normal Sign in with OnePass button. Same-site deployments (your domain + OnePass subdomain) restore silently.

## Who runs this store?

The Integrated Computer Society (ICS) at Navotas Polytechnic College, for the ICS OnePass ecosystem. Identity and consent decisions remain in OnePass; this store handles presentation and curation only.
