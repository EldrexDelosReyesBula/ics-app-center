import { ImageResponse } from "next/og";
import { headers } from "next/headers";

/**
 * Shared social-card renderer for opengraph-image / twitter-image.
 * The logo URL is built from the request host so the card works on any
 * deployment origin (localhost, Vercel preview, production domain).
 */
export function renderSocialCard() {
  const requestHeaders = headers();
  const host = requestHeaders.get("host") ?? "localhost:3000";
  const forwardedProto = requestHeaders.get("x-forwarded-proto");
  const proto = forwardedProto ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const logoUrl = `${proto}://${host}/logo.png`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "64px 72px",
          background: "linear-gradient(120deg, #09090b 0%, #160408 55%, #8c1d27 130%)",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoUrl} width={440} height={327} alt="ICS App Center logo" />
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 52, width: 520 }}>
          <div
            style={{
              display: "flex",
              fontSize: 24,
              letterSpacing: 4,
              color: "#e8cd7a",
              fontWeight: 700,
              textTransform: "uppercase",
            }}
          >
            ICS OnePass ecosystem
          </div>
          <div style={{ display: "flex", fontSize: 72, fontWeight: 800, lineHeight: 1.05, marginTop: 18 }}>ICS App Center</div>
          <div style={{ display: "flex", fontSize: 30, lineHeight: 1.35, marginTop: 20, color: "#d4d4d8" }}>
            Every ICS app. One sign-in.
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
