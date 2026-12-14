import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { adminError, authorizeAdmin } from "@/lib/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** DELETE: remove an override (app falls back to OnePass defaults). */
export async function DELETE(request: Request, { params }: { params: { appId: string } }) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    await getAdminDb().collection("app_overrides").doc(params.appId).delete();
    return NextResponse.json({ success: true });
  } catch (error) {
    return adminError(error);
  }
}
