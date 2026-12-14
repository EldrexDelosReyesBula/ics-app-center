"use strict";
/**
 * Silent SSO relay page script (@icsnpc/onepass-members/silent-callback).
 *
 * Host this script (copy dist/silent-callback.js next to
 * silent-callback.html, or point the page at the published file) on your
 * app origin at the registered silentRedirectUri. The hidden iframe from
 * attemptSilentSso() lands here after /oauth/authorize?prompt=none; this
 * script relays the code or error to the parent page — and nothing else.
 * It never exchanges the code itself: the parent app does that with its
 * PKCE verifier, so tokens stay on the app origin.
 */
(function relaySilentCallback() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const error = params.get('error');
    const state = params.get('state') || '';
    const errorDescription = params.get('error_description');
    if (!document.referrer) {
        return;
    }
    let targetOrigin;
    try {
        targetOrigin = new URL(document.referrer).origin;
    }
    catch {
        return;
    }
    const message = { type: 'ONEPASS_SSO_RESULT', state };
    if (code) {
        message.code = code;
    }
    else if (error) {
        message.error = error;
    }
    if (errorDescription) {
        message.error_description = errorDescription;
    }
    window.parent.postMessage(message, targetOrigin);
})();
//# sourceMappingURL=silent-callback.js.map