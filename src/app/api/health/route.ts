import { NextResponse } from "next/server";
import { isFirebaseConfigured, isSignInConfigured } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Liveness + configuration flags for deploy checks (no secrets, no PII). */
export function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "ics-app-center",
      version: process.env.npm_package_version ?? "1.0.0",
      time: new Date().toISOString(),
      onepassSignInConfigured: isSignInConfigured,
      firebaseConfigured: isFirebaseConfigured,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
