function originOf(value, fallback) {
  try {
    return new URL(value || fallback).origin;
  } catch {
    return fallback;
  }
}

const onepassOrigin = originOf(
  process.env.NEXT_PUBLIC_ONEPASS_BASE_URL,
  "https://onepass-gdbe.onrender.com",
);
const localOnePassOrigin = "http://localhost:8000";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Phosphor's icon context calls React.createContext at module load; it must
  // be bundled into the client layer instead of externalized to the RSC layer
  // (where createContext does not exist). Same for the ESM OnePass SDK.
  transpilePackages: ["@phosphor-icons/react", "@icsnpc/onepass-members"],
  images: {
    // App logos come from developer-provided URLs in OnePass. They render
    // through next/image for https hosts; the UI falls back to a monogram
    // tile for anything else (handled in AppLogo).
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            // connect-src must include the OnePass origin: the browser SDK
            // calls /oauth/token, /oauth/userinfo, and /oauth/revoke there.
            // frame-src allows the silent-SSO (prompt=none) iframe probe.
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "font-src 'self' data:",
              "img-src 'self' data: blob: https:",
              `connect-src 'self' ${onepassOrigin} ${localOnePassOrigin} https://*.googleapis.com https://*.firebaseio.com https://*.firebasedatabase.app wss://*.firebaseio.com`,
              `frame-src 'self' ${onepassOrigin} ${localOnePassOrigin}`,
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self' https:",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
