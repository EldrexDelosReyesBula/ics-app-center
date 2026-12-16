import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { adminError, authorizeAdmin, badRequest, readJsonBody } from "@/lib/admin-api";
import { CLAIM_REQUEST_COLLECTION } from "@/lib/listings-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/claims/[id] — body { action: "approve" | "reject" }
 *
 * Approval assigns the storefront listing to the requester (a collaborator or
 * new maintainer who is not the OAuth owner). It changes nothing in OnePass:
 * the developer's OAuth client, scopes, and redirect URIs stay exactly as they
 * are. The decision is recorded on the request and on the ownership document.
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const action = body?.action;
    if (action !== "approve" && action !== "reject") {
      return badRequest('action must be "approve" or "reject".');
    }

    const db = getAdminDb();
    const requestRef = db.collection(CLAIM_REQUEST_COLLECTION).doc(params.id);
    const snapshot = await requestRef.get();
    if (!snapshot.exists) {
      return NextResponse.json({ success: false, error: "not_found" }, { status: 404 });
    }
    const record = snapshot.data() ?? {};
    if (record.status !== "pending") {
      return NextResponse.json(
        { success: false, error: "already_decided", message: `This request is already ${String(record.status)}.` },
        { status: 409 },
      );
    }
    const appId = typeof record.appId === "string" ? record.appId : "";
    const requesterHash = typeof record.requesterHash === "string" ? record.requesterHash : "";
    if (!appId || requesterHash.length !== 64) {
      return NextResponse.json({ success: false, error: "invalid_request_record" }, { status: 422 });
    }

    const batch = db.batch();
    batch.set(
      requestRef,
      {
        status: action === "approve" ? "approved" : "rejected",
        decidedAt: FieldValue.serverTimestamp(),
        decidedBy: auth.admin.userHash,
      },
      { merge: true },
    );

    if (action === "approve") {
      batch.set(db.collection("app_listing_owners").doc(appId), {
        appId,
        ownerHash: requesterHash,
        claimedAt: FieldValue.serverTimestamp(),
        approvedBy: auth.admin.userHash,
      });
      batch.set(
        db.collection("app_listings").doc(appId),
        { appId, isClaimed: true, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
      // One listing has one owner: retire competing requests for the same app.
      const siblings = await db
        .collection(CLAIM_REQUEST_COLLECTION)
        .where("appId", "==", appId)
        .where("status", "==", "pending")
        .get();
      siblings.docs
        .filter((doc) => doc.id !== params.id)
        .forEach((doc) => {
          batch.set(
            doc.ref,
            { status: "rejected", decidedAt: FieldValue.serverTimestamp(), decidedBy: auth.admin.userHash },
            { merge: true },
          );
        });
    }

    await batch.commit();
    return NextResponse.json({ success: true, data: { id: params.id, appId, status: action === "approve" ? "approved" : "rejected" } });
  } catch (error) {
    return adminError(error);
  }
}
