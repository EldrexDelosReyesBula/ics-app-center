# For admins

The admin console at `/admin` curates how the live OnePass catalog is presented: categories with visibility rules, featured picks, per-app listing overrides, and the user-report queue. It never edits the OnePass applications themselves — approvals, suspensions, scopes, and manifests stay in OnePass.

## Who can enter

- You must be signed in with an ICS admin OnePass account (role claim), or have your subject hash allowlisted server-side for deployments where userinfo carries no role.
- Every admin API call re-verifies your bearer token against OnePass on the server. Browser-side hiding is never the only gate.
- Writes require the store’s server-side admin credentials. Without them the console explains the situation and the storefront keeps running read-only — ask the store operator if admin saves return a “not configured” notice.

## Categories

Categories are the storefront’s organization layer. Each category has a name, slug, optional description, sort order, and a visibility — **Everyone**, **Members only**, or **Admins only**. An app assigned to a category inherits that visibility in the store, which is how member-only or admin-only shelves are built without touching OnePass registrations.

1. Create with name + visibility (slug is generated; keep slugs stable once apps are assigned).
2. Order controls chip order on the home page filter bar.
3. Deleting a category unassigns its apps; they fall back to their OnePass visibility. Deletion does not delete apps.

A starter set (Productivity, Attendance & Events, Utilities, Member Services, Admin Tools) can be loaded by the operator on a fresh store; categories are equally easy to create here one by one.

## Featured apps

Feature any live catalog app and set its order (lower first). The top pick renders as the hero stacked card; the next few render as side picks. Unfeaturing is instant. If nothing is featured, the rail surfaces verified listings and labels them as verified picks instead of inventing curation. Prefer currently published, well-described listings with working privacy/terms links.

## App listings (overrides)

| Control | Effect |
| --- | --- |
| Category assignment | Places the app under a category; category visibility wins over OnePass visibility in the store. |
| Tags | Extra search words (matched by storefront search). Keep them factual and lowercase. |
| Hide | Removes the listing from public browsing. Admins still see a preview warning on the detail page. The app keeps working in OnePass. |

## Reports

Reports arrive from each app page’s Report button with a reason, free-text details, and timestamps. Reporter identity is never displayed — at most a hashed ID is stored. Work the queue with three statuses:

- **Open** — new, needs review.
- **Reviewing** — you are checking it (ask the developer in OnePass, verify links/permissions).
- **Resolved** — handled. If the app itself must be suspended, do it in the OnePass Admin panel; the listing then disappears from the catalog automatically.

## Daily routine

1. Check Reports for anything Open, especially impersonation or permission-abuse claims.
2. Review newly published OnePass apps on the storefront: logo, description, privacy/terms links, scope sanity.
3. Refresh Featured when an official tool launches; keep category assignments consistent after visibility changes in OnePass.
4. Hide broken or misleading listings first, resolve the underlying issue in OnePass second.

> **Curation is presentation, not governance.** Hiding or unfeaturing here does not suspend an app, revoke tokens, or change scopes. For enforcement — suspensions, scope approvals, operator assignments — always act in OnePass, then reflect the outcome here through curation if needed.

Data-handling guarantees: [Security & privacy](/docs/security).
