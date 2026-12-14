import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { webhookSecret } from "@/lib/env-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook receiver for OnePass / MCP-driven app metadata events.
 *
 * POST with header `X-AppCenter-Webhook-Secret: <APP_CENTER_WEBHOOK_SECRET>`
 * and a JSON body such as:
 *   { "event": "app.updated", "appId": "op_live_client_...", ... }
 * Only allowlisted fields are stored (event, appId, client_id) in the
 * `webhook_events` Firestore collection — payload bodies are never kept,
 * so no personal data can enter the App Center through this route.
 * Re-delivery is idempotent-safe: events are append-only log lines.
 */

function secretMatches(candidate: string | null): boolean {
  if (!webhookSecret || !candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(webhookSecret);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function GET() {
  return NextResponse.json({
    service: "ics-app-center-webhooks",
    endpoint: "/api/webhooks/onepass",
    method: "POST",
    authHeader: "X-AppCenter-Webhook-Secret",
    acceptedEvents: ["app.updated", "app.published", "app.suspended", "app.created_via_mcp", "app.secret_rotated_via_mcp"],
    bodyExample: { event: "app.updated", appId: "op_live_client_..." },
    configured: webhookSecret.length > 0,
  });
}

export async function POST(request: Request) {
  if (!webhookSecret) {
    return NextResponse.json(
      { success: false, error: "webhook_not_configured", message: "APP_CENTER_WEBHOOK_SECRET is not set on the server." },
      { status: 503 },
    );
  }
  if (!secretMatches(request.headers.get("x-appcenter-webhook-secret"))) {
    return NextResponse.json({ success: false, error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ success: false, error: "invalid_request", message: "JSON body is required." }, { status: 400 });
  }

  const event = typeof body.event === "string" ? body.event.slice(0, 80) : "app.updated";
  const appIdRaw = body.appId ?? body.client_id ?? body.clientId;
  const appId = typeof appIdRaw === "string" ? appIdRaw.slice(0, 128) : null;

  try {
    const db = getAdminDb();
    const ref = await db.collection("webhook_events").add({
      event,
      appId,
      receivedAt: FieldValue.serverTimestamp(),
      fieldKeys: Object.keys(body).slice(0, 40),
    });
    return NextResponse.json({ success: true, received: true, event, appId, id: ref.id }, { status: 202 });
  } catch (error) {
    if (error instanceof Error && error.name === "AdminNotConfiguredError") {
      return NextResponse.json(
        { success: false, error: "admin_sdk_not_configured", message: "Set FIREBASE_SERVICE_ACCOUNT_JSON to enable webhook storage." },
        { status: 503 },
      );
    }
    return NextResponse.json({ success: false, error: "server_error" }, { status: 500 });
  }
}
