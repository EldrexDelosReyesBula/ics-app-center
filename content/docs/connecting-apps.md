# Connecting apps

“Connect” is the App Center’s version of Install. It never installs code on your device and never gives this store your password — it asks OnePass for consent for the target app, under your OnePass account, without leaving the App Center when possible.

## Embedded consent (modal / bottom-sheet)

1. Open the app’s listing and review its description, developer, and declared permissions.
2. Press **Connect**. A consent window opens right here — a dialog on desktop, a bottom-sheet on smaller screens. OnePass renders its consent card inside the window; you stay in the App Center the whole time.
3. On the OnePass consent card inside the window, check the app name, trust badge, and every scope. Approve or deny there — the decision is made on OnePass, not here.
4. On approve, OnePass hands the result back to the App Center securely. The store confirms it once, revokes the temporary token immediately, and marks the app **Connected**. The window closes and the card updates in place.
5. On deny, nothing is connected and you can simply try again or close the window.

> **Having trouble in the window?** Use **Full-page consent** in the modal footer. Some browsers (and signed-out cross-site sessions) cannot load OnePass sign-in inside a frame — the full-page flow is the same consent on OnePass, just in its own tab. Prefer it whenever the embedded window stays blank or asks you to sign in in a way that doesn’t complete.

## What happens to tokens?

The authorization code is exchanged exactly once to prove consent succeeded. That access token is then revoked and discarded. The App Center never stores third-party access tokens, never calls the app on your behalf, and keeps only a hashed install record (SHA-256 of your OnePass subject ID + the public app ID) so the storefront can show “Connected” consistently.

## Connected apps panel (in the App Center)

Your authorizations are visible without leaving the store:

- Open **Connected apps** from the header, account menu, or mobile tab bar (the old `/installed` address forwards there).
- Each entry shows the app, when you connected, and every granted permission in plain language.
- **Revoke** ends access immediately: OnePass invalidates consent and tokens and notifies the app by webhook.
- Deeper controls — pausing an app, deactivating its usage, or requesting deletion of your data at that app — live in [OnePass Connected Apps](https://onepass-gdbe.onrender.com/onepass/apps). Each panel entry links there.

## Who can connect what

| Listing visibility | Who can connect |
| --- | --- |
| Everyone | Anyone — signed out (OnePass will ask you to sign in during consent) or signed in. |
| Members only | Any signed-in OnePass account (member, developer, or admin). |
| Admins only / Admin system | ICS admin OnePass accounts only. The Connect button explains this before you start. |

Category visibility works the same way: when an admin assigns an app to a members-only or admins-only category, the listing inherits that restriction here. All approved apps stay listed for everyone to browse as part of the ecosystem — the restriction applies to connecting. OnePass enforces its own rules again on every API call.

## Troubleshooting

| What you see | What it means |
| --- | --- |
| Embedded window stays blank | The frame was blocked (browser or sign-in cookies). Use **Full-page consent** in the modal footer. |
| “Could not connect” / REDIRECT_URI_MISMATCH on OnePass | The app owner has not registered this store’s callback address in the OnePass Developer Console yet. **Developers:** add `https://icsapp-center.vercel.app/install/callback` (and `https://icsapp-center.web.app/install/callback` if you also support that origin) to your app’s Redirect URIs, then get the change approved under Version History. Nothing was connected. |
| Consent was cancelled | You pressed Deny (or closed the tab) on OnePass. Just press Connect again when ready. |
| Sign-in loop or device challenge | OnePass device-trust intercepted the sign-in on a new browser. Approve the device or use the email code on OnePass, then retry Connect. |
| App says Connected here but fails there | Consent succeeded here; the failure is inside the app. Use its homepage/support link, or revoke and reconnect from Connected apps. |

> **Your password never touches this site.** Passwords, OTPs, and 2FA stay on OnePass. This storefront only receives the OAuth result. If any page ever asks for your OnePass password here, close it and report the page.

Building the app instead? See [For developers](/docs/developers) for the redirect-URI registration Connect depends on.
