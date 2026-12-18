import type { Metadata } from "next";
import { fetchPublicApps } from "@/lib/onepass-server";
import { isAppId } from "@/lib/listing";
import type { PublicApp } from "@/lib/types";
import { EmbedAppCard } from "./embed-app-card";

export const revalidate = 300;

async function loadApp(id: string): Promise<PublicApp | null> {
  if (!isAppId(id)) return null;
  try {
    const { apps } = await fetchPublicApps();
    return apps.find((app) => app.id === id) ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const app = await loadApp(params.id);
  return {
    title: app ? `${app.name} — ICS App Center` : "ICS App Center card",
    description: app?.description ?? "An app listing from the ICS App Center.",
    robots: { index: false, follow: false },
  };
}

/**
 * Embeddable app card. Framed by developer sites/portfolios; the root layout
 * strips the App Center header/footer for /embed/* and next.config.mjs allows
 * framing via frame-ancestors on this path only.
 */
export default async function EmbedAppPage({ params }: { params: { id: string } }) {
  const initialApp = await loadApp(params.id);
  return <EmbedAppCard appId={params.id} initialApp={initialApp} />;
}
