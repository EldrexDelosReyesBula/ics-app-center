import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchPublicApps } from "@/lib/onepass-server";
import { clampText } from "@/lib/utils";
import type { PublicApp } from "@/lib/types";
import { AppDetail } from "./app-detail";

export const revalidate = 120;

/** Server-side lookup so metadata and first paint come from the real catalog. */
async function loadApp(id: string): Promise<PublicApp | null> {
  try {
    const { apps } = await fetchPublicApps();
    return apps.find((app) => app.id === id) ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const app = await loadApp(params.id);
  if (!app) {
    return { title: "App not found", description: "This listing is not available in the ICS App Center." };
  }
  const description =
    clampText(app.description, 160) ||
    `${app.name} in the ICS App Center. Connect with OnePass sign-in.`;
  return {
    title: app.name,
    description,
    openGraph: {
      title: `${app.name} — ICS App Center`,
      description,
      type: "website",
      ...(app.logo_url ? { images: [{ url: app.logo_url, alt: `${app.name} logo` }] } : {}),
    },
  };
}

export default async function AppDetailPage({ params }: { params: { id: string } }) {
  const app = await loadApp(params.id);
  if (!app) notFound();
  return (
    <Suspense
      fallback={
        <div className="container space-y-6 py-10" aria-label="Loading app">
          <Skeleton className="h-56" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Skeleton className="h-72 lg:col-span-2" />
            <Skeleton className="h-72" />
          </div>
        </div>
      }
    >
      <AppDetail initialApp={app} />
    </Suspense>
  );
}
