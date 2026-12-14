import { NextResponse } from "next/server";
import { bearerToken, revokeConnectedApp } from "@/lib/onepass-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * DELETE /api/onepass/connected/[appId] — revoke one authorization via
 * OnePass (POST /api/v1/user/apps/{id}/revoke) using the caller's bearer.
 * OnePass revokes consent + tokens and fires the app webhook; this proxy
 * only forwards the outcome.
 */
export async function DELETE(request: Request, { params }: { params: { appId: string } }) {
  const token = bearerToken(request);
  if (!token) {
    return NextResponse.json(
      { success: false, error: "unauthorized", message: "Sign in with OnePass to manage connected apps." },
      { status: 401 },
    );
  }
  const result = await revokeConnectedApp(token, params.appId);
  const body = result.body !== null && typeof result.body === "object" ? (result.body as Record<string, unknown>) : {};
  return NextResponse.json(
    {
      success: result.ok,
      status: typeof body.status === "string" ? body.status : result.ok ? "revoked" : "error",
      message: typeof body.message === "string" ? body.message : result.ok ? "Application access revoked." : "Revoke failed.",
    },
    { status: result.ok ? 200 : result.status >= 400 && result.status < 600 ? result.status : 502 },
  );
}
