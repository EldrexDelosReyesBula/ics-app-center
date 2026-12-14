"use client";

import useSWR from "swr";
import type { AppsResponse } from "@/lib/types";

/**
 * Live OnePass catalog via the /api/onepass/apps proxy (cached server-side,
 * revalidates in the browser). Nothing here is hardcoded: if OnePass is
 * down the hook surfaces an error and the UI shows a retry state.
 */

async function fetcher(url: string): Promise<AppsResponse> {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  const body = (await response.json().catch(() => null)) as AppsResponse | { message?: string } | null;
  if (!response.ok || !body || !("data" in body)) {
    const message = body && "message" in body && body.message ? body.message : `Catalog request failed (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return body;
}

export function useApps() {
  const { data, error, isLoading, mutate } = useSWR<AppsResponse>("/api/onepass/apps", fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  });
  return {
    apps: data?.data ?? [],
    source: data?.source ?? null,
    fetchedAt: data?.fetchedAt ?? null,
    isLoading,
    error: error instanceof Error ? error : null,
    reload: () => void mutate(),
  };
}
