# Getting started

The App Center is the public storefront for ICS ecosystem tools. Every listing you see is read live from OnePass — if a developer updates their app there, it updates here automatically. You do not need an account to browse; you need OnePass sign-in only to connect member-only or admin-only apps.

## Find an app

1. Type in the search bar on the [storefront](/). Search matches app names, descriptions, developer names, categories, and tags — multiple words must all match.
2. Use the filter chips to narrow by category, or by visibility: **Everyone**, **Members only**, or **Admins only**. Every approved ecosystem app is listed for everyone to browse — visibility controls who may *connect*, not who may view the listing.
3. Sort by name or by fewest/most permissions if you want the smallest access footprint first.
4. Open any card for the full listing: description, developer, collaborators, declared permissions, and links. Nothing connects until you press **Connect** and approve on OnePass.

## Reading a listing

| Signal | What it means |
| --- | --- |
| Verified by ICS | The developer account's institutional email is verified in OnePass. It is not a code audit — still check permissions. |
| Everyone / Members only / Admins only | Who may connect. Members-only needs any OnePass sign-in; admin-only needs an ICS admin account. |
| CardShell widget | The app can appear as a live widget inside OnePass Admin (validated by OnePass). |
| Tool operators | Designated OnePass operators may run scanning/check-in tools for this app. |
| Admin system | OnePass marks it as an administrator system. Connecting is restricted to admins. |
| Permissions list | The exact OAuth scopes the app declared in OnePass. You see this list again on the OnePass consent screen. |

## Featured, verified, and recent rails

- **Featured** — picked and ordered by ICS admins in the App Center admin console. Until admins pin picks, the rail surfaces verified listings and says so.
- **Verified by ICS** — live filter of listings whose developer is email-verified in OnePass.
- **Recently added** — shown only when OnePass provides listing dates.

> **Signed out? You still see the public store.** Everyone-listed apps are fully browsable signed out. Member-only and admin-only listings appear after OnePass sign-in — the storefront tells you how many are hidden behind sign-in instead of pretending they do not exist.

## Report a problem

Every app page has a Report button. Reports go to ICS admins only (never to the developer automatically) and are stored without your name, email, or student number. Use it for misleading descriptions, suspicious behavior, unnecessary permissions, impersonation, or broken links.

Next: [Connecting apps](/docs/connecting-apps) explains consent, what happens to tokens, and how to manage or revoke connections.
