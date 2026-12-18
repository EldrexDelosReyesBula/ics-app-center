"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Icon } from "@/components/lyra/icon";
import { currentAccessToken, useSession } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { useStoreData } from "@/hooks/use-store-data";
import { AppLogo } from "@/components/store/app-logo";
import { EmptyState } from "@/components/store/empty-state";
import { formatDate, slugify } from "@/lib/utils";
import type { EnrichedApp, StoreCategory, Visibility } from "@/lib/types";

/**
 * App Center Admin console (/admin).
 * Access requires a verified OnePass admin session (role claim or server
 * allowlist). Every write goes to /api/admin/*, which re-verifies the
 * bearer token server-side before using the Firebase Admin SDK.
 */

type Tab = "categories" | "featured" | "overrides" | "claims" | "category-requests" | "reports";

interface AdminClaim {
  id: string;
  appId: string;
  requesterName: string | null;
  requesterHashPrefix: string | null;
  note: string | null;
  status: string;
  createdAt: string | null;
}

interface AdminCategoryRequest {
  id: string;
  appId: string;
  name: string;
  description: string | null;
  status: string;
  categorySlug: string | null;
  createdAt: string | null;
  requesterName: string | null;
  requesterHashPrefix: string | null;
}

interface AdminReport {
  id: string;
  appId: string | null;
  appName: string | null;
  reason: string | null;
  details: string | null;
  status: string;
  createdAt: string | null;
}

class AdminApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await currentAccessToken();
  const response = await fetch(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${token ?? ""}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body = (await response.json().catch(() => null)) as { message?: string; data?: T } | null;
  if (!response.ok) throw new AdminApiError(body?.message ?? `Request failed (HTTP ${response.status}).`, response.status);
  return (body?.data ?? body) as T;
}

const selectClass =
  "h-10 appearance-none rounded-xl border border-input bg-background py-2 pl-3 pr-9 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background";

const inputClass = "h-10 rounded-xl text-sm";

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-[13px] font-medium text-muted-foreground">
      {children}
    </label>
  );
}

/* ------------------------------------------------------------------ */

function CategoryRow({
  category,
  onChanged,
  onSdkMissing,
}: {
  category: StoreCategory;
  onChanged: () => void;
  onSdkMissing: () => void;
}) {
  const { toast } = useToast();
  const [name, setName] = React.useState(category.name);
  const [slug, setSlug] = React.useState(category.slug);
  const [description, setDescription] = React.useState(category.description ?? "");
  const [visibility, setVisibility] = React.useState<Visibility>(category.visibility);
  const [sortOrder, setSortOrder] = React.useState(String(category.sortOrder));
  const [busy, setBusy] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  async function save() {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/categories/${category.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, slug, description, visibility, sortOrder: Number(sortOrder) || 0 }),
      });
      toast(`Category “${name}” saved.`);
      onChanged();
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) onSdkMissing();
      toast(error instanceof Error ? error.message : "Save failed.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/categories/${category.id}`, { method: "DELETE" });
      toast(`Category “${category.name}” deleted. Assigned apps fall back to OnePass visibility.`, "info");
      onChanged();
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) onSdkMissing();
      toast(error instanceof Error ? error.message : "Delete failed.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="grid gap-1 lg:col-span-2">
          <FieldLabel htmlFor={`cat-name-${category.id}`}>Name</FieldLabel>
          <Input id={`cat-name-${category.id}`} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </div>
        <div className="grid gap-1">
          <FieldLabel htmlFor={`cat-slug-${category.id}`}>Slug</FieldLabel>
          <Input id={`cat-slug-${category.id}`} value={slug} onChange={(e) => setSlug(slugify(e.target.value))} className={inputClass} />
        </div>
        <div className="grid gap-1">
          <FieldLabel htmlFor={`cat-vis-${category.id}`}>Visibility</FieldLabel>
          <select id={`cat-vis-${category.id}`} value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)} className={selectClass}>
            <option value="all">Everyone</option>
            <option value="member_only">Members only</option>
            <option value="admin_only">Admins only</option>
          </select>
        </div>
        <div className="grid gap-1">
          <FieldLabel htmlFor={`cat-order-${category.id}`}>Order</FieldLabel>
          <Input id={`cat-order-${category.id}`} type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className={inputClass} />
        </div>
        <div className="flex items-end gap-2">
          <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>
            Save
          </Button>
          {confirmDelete ? (
            <>
              <Button type="button" size="sm" variant="destructive" disabled={busy} onClick={() => void remove()}>
                Confirm delete
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setConfirmDelete(false)}>
                Keep
              </Button>
            </>
          ) : (
            <Button type="button" size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}>
              <Icon name="trash" size={16} />
              Delete
            </Button>
          )}
        </div>
      </div>
      <div className="mt-3 grid gap-1">
        <FieldLabel htmlFor={`cat-desc-${category.id}`}>Description (shown under the filter chip)</FieldLabel>
        <Input id={`cat-desc-${category.id}`} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} placeholder="Optional" />
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */

function FeaturedRow({
  app,
  onChanged,
  onSdkMissing,
}: {
  app: EnrichedApp;
  onChanged: () => void;
  onSdkMissing: () => void;
}) {
  const { toast } = useToast();
  const [order, setOrder] = React.useState(String(app.featuredOrder === Number.MAX_SAFE_INTEGER ? 0 : app.featuredOrder));
  const [busy, setBusy] = React.useState(false);

  async function toggle() {
    setBusy(true);
    try {
      if (app.featured) {
        await adminFetch(`/api/admin/featured/${encodeURIComponent(app.id)}`, { method: "DELETE" });
        toast(`${app.name} removed from Featured.`, "info");
      } else {
        await adminFetch("/api/admin/featured", {
          method: "POST",
          body: JSON.stringify({ appId: app.id, sortOrder: Number(order) || 0 }),
        });
        toast(`${app.name} is now featured.`);
      }
      onChanged();
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) onSdkMissing();
      toast(error instanceof Error ? error.message : "Update failed.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function saveOrder() {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/featured/${encodeURIComponent(app.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ sortOrder: Number(order) || 0 }),
      });
      toast("Featured order saved.");
      onChanged();
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) onSdkMissing();
      toast(error instanceof Error ? error.message : "Save failed.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3.5">
      <AppLogo name={app.name} logoUrl={app.logo_url} appId={app.id} className="size-11" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-[15px] font-semibold">{app.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {app.developer.name ?? "ICS developer"}
          {app.hiddenInStore ? " · Hidden in store" : ""}
        </p>
      </div>
      {app.featured ? (
        <span className="flex items-center gap-2">
          <label className="sr-only" htmlFor={`feat-order-${app.id}`}>Featured order for {app.name}</label>
          <Input id={`feat-order-${app.id}`} type="number" value={order} onChange={(e) => setOrder(e.target.value)} className="h-9 w-20 rounded-xl text-sm" />
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void saveOrder()}>
            Set order
          </Button>
        </span>
      ) : null}
      <Button
        type="button"
        size="sm"
        variant={app.featured ? "secondary" : "default"}
        disabled={busy}
        onClick={() => void toggle()}
        aria-pressed={app.featured}
      >
        <Icon name="star" size={15} weight={app.featured ? "fill" : "duotone"} />
        {app.featured ? "Featured" : "Feature"}
      </Button>
    </li>
  );
}

/* ------------------------------------------------------------------ */

function OverrideRow({
  app,
  categories,
  onChanged,
  onSdkMissing,
}: {
  app: EnrichedApp;
  categories: StoreCategory[];
  onChanged: () => void;
  onSdkMissing: () => void;
}) {
  const { toast } = useToast();
  const [categorySlug, setCategorySlug] = React.useState(app.storeCategorySlug ?? "");
  const [tags, setTags] = React.useState(app.tags.join(", "));
  const [hidden, setHidden] = React.useState(app.hiddenInStore);
  const [busy, setBusy] = React.useState(false);

  async function save() {
    setBusy(true);
    try {
      await adminFetch("/api/admin/overrides", {
        method: "POST",
        body: JSON.stringify({
          appId: app.id,
          categorySlug: categorySlug === "" ? null : categorySlug,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
          hidden,
        }),
      });
      toast(`Listing settings saved for ${app.name}.`);
      onChanged();
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) onSdkMissing();
      toast(error instanceof Error ? error.message : "Save failed.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="flex items-center gap-3">
        <AppLogo name={app.name} logoUrl={app.logo_url} appId={app.id} className="size-11" />
        <div className="min-w-0">
          <p className="truncate font-display text-[15px] font-semibold">{app.name}</p>
          <p className="truncate text-xs text-muted-foreground">OnePass visibility: {app.visibility}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <span className="grid gap-1">
          <FieldLabel htmlFor={`ov-cat-${app.id}`}>Category</FieldLabel>
          <select id={`ov-cat-${app.id}`} value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} className={selectClass}>
            <option value="">None (OnePass visibility)</option>
            {categories.map((category) => (
              <option key={category.id} value={category.slug}>
                {category.name} ({category.visibility})
              </option>
            ))}
          </select>
        </span>
        <span className="grid gap-1">
          <FieldLabel htmlFor={`ov-tags-${app.id}`}>Tags (comma separated)</FieldLabel>
          <Input id={`ov-tags-${app.id}`} value={tags} onChange={(e) => setTags(e.target.value)} className="h-10 w-48 rounded-xl text-sm" placeholder="attendance, qr" />
        </span>
        <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm">
          <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} className="size-4 accent-[#8c1d27]" />
          Hide
        </label>
        <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */

export default function AdminPage() {
  const session = useSession();
  const store = useStoreData();
  const { toast } = useToast();
  const [tab, setTab] = React.useState<Tab>("categories");
  const [sdkMissing, setSdkMissing] = React.useState(false);
  const [categories, setCategories] = React.useState<StoreCategory[]>([]);
  const [reports, setReports] = React.useState<AdminReport[]>([]);
  const [claims, setClaims] = React.useState<AdminClaim[]>([]);
  const [categoryRequests, setCategoryRequests] = React.useState<AdminCategoryRequest[]>([]);
  const [confirmClaimId, setConfirmClaimId] = React.useState<string | null>(null);
  const [adminLoading, setAdminLoading] = React.useState(true);
  const [appQuery, setAppQuery] = React.useState("");

  // Create-category form
  const [newName, setNewName] = React.useState("");
  const [newDescription, setNewDescription] = React.useState("");
  const [newVisibility, setNewVisibility] = React.useState<Visibility>("all");
  const [creating, setCreating] = React.useState(false);

  const isAdmin = session.user?.isAdmin === true;

  const loadAdminData = React.useCallback(async () => {
    if (!isAdmin) return;
    setAdminLoading(true);
    try {
      const [cats, reps, claimList, requestList] = await Promise.all([
        adminFetch<StoreCategory[]>("/api/admin/categories"),
        adminFetch<AdminReport[]>("/api/admin/reports"),
        adminFetch<AdminClaim[]>("/api/admin/claims?status=pending").catch(() => [] as AdminClaim[]),
        adminFetch<AdminCategoryRequest[]>("/api/admin/category-requests?status=pending").catch(
          () => [] as AdminCategoryRequest[],
        ),
      ]);
      setCategories(cats);
      setReports(reps);
      setClaims(claimList);
      setCategoryRequests(requestList);
      setSdkMissing(false);
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) {
        setSdkMissing(true);
      } else {
        toast(error instanceof Error ? error.message : "Could not load admin data.", "error");
      }
    } finally {
      setAdminLoading(false);
    }
  }, [isAdmin, toast]);

  React.useEffect(() => {
    if (isAdmin) void loadAdminData();
    if (session.status === "anonymous") setAdminLoading(false);
  }, [isAdmin, loadAdminData, session.status]);

  async function createCategory(event: React.FormEvent) {
    event.preventDefault();
    if (!newName.trim() || creating) return;
    setCreating(true);
    try {
      await adminFetch("/api/admin/categories", {
        method: "POST",
        body: JSON.stringify({ name: newName.trim(), description: newDescription.trim() || null, visibility: newVisibility, sortOrder: categories.length }),
      });
      toast(`Category “${newName.trim()}” created.`);
      setNewName("");
      setNewDescription("");
      void loadAdminData();
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) setSdkMissing(true);
      toast(error instanceof Error ? error.message : "Create failed.", "error");
    } finally {
      setCreating(false);
    }
  }

  async function setReportStatus(report: AdminReport, status: string) {
    try {
      await adminFetch(`/api/admin/reports/${report.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      setReports((current) => current.map((r) => (r.id === report.id ? { ...r, status } : r)));
      toast("Report status updated.");
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) setSdkMissing(true);
      toast(error instanceof Error ? error.message : "Update failed.", "error");
    }
  }

  async function decideClaim(claim: AdminClaim, action: "approve" | "reject") {
    try {
      await adminFetch(`/api/admin/claims/${claim.id}`, { method: "POST", body: JSON.stringify({ action }) });
      setClaims((current) => current.filter((entry) => entry.id !== claim.id));
      setConfirmClaimId(null);
      toast(action === "approve" ? "Listing claim approved." : "Listing claim rejected.");
      void loadAdminData();
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) setSdkMissing(true);
      toast(error instanceof Error ? error.message : "Decision failed.", "error");
    }
  }

  async function decideCategoryRequest(request: AdminCategoryRequest, action: "approve" | "reject") {
    try {
      const result = await adminFetch<{ message?: string }>(
        `/api/admin/category-requests/${request.id}`,
        { method: "POST", body: JSON.stringify({ action }) },
      );
      setCategoryRequests((current) => current.filter((entry) => entry.id !== request.id));
      toast(
        result.message ?? (action === "approve" ? "Category approved and assigned." : "Category request rejected."),
      );
      void loadAdminData();
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) setSdkMissing(true);
      toast(error instanceof Error ? error.message : "Decision failed.", "error");
    }
  }

  if (session.status === "loading") {
    return (
      <div className="container max-w-5xl space-y-4 py-12" aria-label="Loading admin console">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!session.signInConfigured) {
    return (
      <div className="container max-w-2xl py-12">
        <EmptyState icon="lock" title="Admin sign-in is not available yet" description="The admin console needs OnePass sign-in for this deployment. Please check back after the store operator finishes setup, or run the storefront signed out in the meantime.">
          <Button variant="outline" onClick={() => window.location.reload()}>Reload</Button>
        </EmptyState>
      </div>
    );
  }

  if (session.status === "anonymous") {
    return (
      <div className="container max-w-2xl py-12">
        <EmptyState icon="shield" title="Admins only" description="Sign in with an ICS admin OnePass account to manage categories, featured apps, listing overrides, and reports.">
          <Button onClick={() => void session.signIn("/admin").catch(() => undefined)}>
            <Icon name="signIn" size={16} /> Sign in with OnePass
          </Button>
        </EmptyState>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="container max-w-2xl py-12">
        <EmptyState icon="shield" title="Admin access required" description="Your OnePass account is signed in, but it does not have the admin role. Ask an ICS admin to grant access in OnePass, then reload this page.">
          <Button variant="outline" onClick={() => void session.refresh()}>Check again</Button>
        </EmptyState>
      </div>
    );
  }

  const filteredApps = store.apps.filter((app) =>
    `${app.name} ${app.developer.name ?? ""}`.toLowerCase().includes(appQuery.trim().toLowerCase()),
  );

  const tabs: { id: Tab; label: string; icon: IconNameForTab; badge?: number }[] = [
    { id: "categories", label: "Categories", icon: "grid", badge: categories.length },
    { id: "featured", label: "Featured apps", icon: "star", badge: store.featured.length },
    { id: "overrides", label: "App listings", icon: "list" },
    { id: "claims", label: "Listing claims", icon: "edit", badge: claims.length || undefined },
    {
      id: "category-requests",
      label: "Category requests",
      icon: "list",
      badge: categoryRequests.length || undefined,
    },
    { id: "reports", label: "Reports", icon: "flag", badge: reports.filter((r) => r.status === "open").length || undefined },
  ];

  return (
    <div className="container max-w-6xl space-y-6 py-10">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2.5 font-display text-3xl font-bold tracking-tight">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Icon name="shield" size={22} />
          </span>
          App Center Admin
        </h1>
        <p className="text-[15px] text-muted-foreground">
          Signed in as {session.user?.name ?? "admin"}. Categories, featured picks, listing overrides, and reports
          are stored in Firestore (`eldrex-9ab27`) and applied to the live OnePass catalog.
        </p>
      </header>

      {sdkMissing ? (
        <div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 text-sm">
          <p className="font-semibold">Firebase Admin SDK is not configured on the server.</p>
          <p className="mt-1 leading-relaxed text-muted-foreground">
            Admin writes return 503 until <code className="rounded bg-muted px-1 font-mono text-xs">FIREBASE_SERVICE_ACCOUNT_JSON</code> is
            set. Generate it in Firebase console → Project settings → Service accounts → Generate new private key,
            paste the JSON (single line) into the deployment env, and redeploy. The storefront keeps working from
            OnePass data in the meantime; only admin changes are paused.
          </p>
        </div>
      ) : null}

      <div role="tablist" aria-label="Admin sections" className="no-scrollbar flex gap-1 overflow-x-auto border-b">
        {tabs.map((entry) => (
          <button
            key={entry.id}
            role="tab"
            aria-selected={tab === entry.id}
            onClick={() => setTab(entry.id)}
            className={
              "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
              (tab === entry.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")
            }
          >
            <Icon name={entry.icon} size={17} />
            {entry.label}
            {entry.badge ? <Badge variant="secondary" className="ml-1">{entry.badge}</Badge> : null}
          </button>
        ))}
      </div>

      {adminLoading ? (
        <div className="space-y-3" aria-label="Loading admin data">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : tab === "categories" ? (
        <section className="space-y-4" aria-label="Categories">
          <Card>
            <CardHeader>
              <CardTitle>New category</CardTitle>
              <CardDescription>
                Slug is generated from the name. Apps assigned to a category inherit its visibility: everyone,
                members only, or admins only.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={createCategory} className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
                <span className="grid gap-1">
                  <FieldLabel htmlFor="new-cat-name">Name</FieldLabel>
                  <Input id="new-cat-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Attendance" className={inputClass} required />
                </span>
                <span className="grid gap-1">
                  <FieldLabel htmlFor="new-cat-desc">Description</FieldLabel>
                  <Input id="new-cat-desc" value={newDescription} onChange={(e) => setNewDescription(e.target.value)} placeholder="Optional" className={inputClass} />
                </span>
                <span className="grid gap-1">
                  <FieldLabel htmlFor="new-cat-vis">Visibility</FieldLabel>
                  <select id="new-cat-vis" value={newVisibility} onChange={(e) => setNewVisibility(e.target.value as Visibility)} className={selectClass}>
                    <option value="all">Everyone</option>
                    <option value="member_only">Members only</option>
                    <option value="admin_only">Admins only</option>
                  </select>
                </span>
                <Button type="submit" disabled={creating || !newName.trim()}>
                  {creating ? "Creating…" : "Create category"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {categories.length === 0 ? (
            <EmptyState icon="grid" title="No categories yet" description="Create your first category above, or run npm run seed on a machine with Firebase Admin credentials to load the starter set." />
          ) : (
            <div className="space-y-3">
              {categories.map((category) => (
                <CategoryRow key={category.id} category={category} onChanged={() => void loadAdminData()} onSdkMissing={() => setSdkMissing(true)} />
              ))}
            </div>
          )}
        </section>
      ) : tab === "featured" ? (
        <section className="space-y-4" aria-label="Featured apps">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:max-w-sm">
              <label htmlFor="admin-app-search" className="sr-only">Search apps</label>
              <Input id="admin-app-search" value={appQuery} onChange={(e) => setAppQuery(e.target.value)} placeholder="Search live OnePass apps…" className="h-11 rounded-xl pl-4" />
            </div>
            <p className="text-sm text-muted-foreground">
              {store.featured.length} featured · lower order shows first in the hero stack.
            </p>
          </div>
          {store.isLoading ? (
            <Skeleton className="h-40" />
          ) : filteredApps.length === 0 ? (
            <EmptyState icon="search" title="No apps match" description="Try a different search. Apps come live from the OnePass public catalog." />
          ) : (
            <ul className="space-y-2.5">
              {filteredApps.map((app) => (
                <FeaturedRow key={app.id} app={app} onChanged={() => void loadAdminData()} onSdkMissing={() => setSdkMissing(true)} />
              ))}
            </ul>
          )}
        </section>
      ) : tab === "overrides" ? (
        <section className="space-y-4" aria-label="App listings">
          <p className="text-sm text-muted-foreground">
            Assign a store category (its visibility wins), add search tags, or hide a listing from the public
            storefront. Changes apply immediately and never alter the OnePass app itself.
          </p>
          <div className="relative max-w-sm">
            <label htmlFor="admin-app-search-2" className="sr-only">Search apps</label>
            <Input id="admin-app-search-2" value={appQuery} onChange={(e) => setAppQuery(e.target.value)} placeholder="Search live OnePass apps…" className="h-11 rounded-xl pl-4" />
          </div>
          {store.isLoading ? (
            <Skeleton className="h-40" />
          ) : (
            <ul className="space-y-2.5">
              {filteredApps.map((app) => (
                <OverrideRow key={app.id} app={app} categories={categories} onChanged={() => void loadAdminData()} onSdkMissing={() => setSdkMissing(true)} />
              ))}
            </ul>
          )}
        </section>
      ) : tab === "claims" ? (
        <section className="space-y-4" aria-label="Listing claims">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-2xl text-sm text-muted-foreground">
              Collaborators and new maintainers ask to manage a storefront listing here. OnePass owners are verified
              automatically and never appear in this queue. Approving changes only the App Center listing — OAuth
              credentials, scopes, and teams stay untouched.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadAdminData()}>
              <Icon name="refresh" size={15} /> Refresh
            </Button>
          </div>
          {claims.length === 0 ? (
            <EmptyState
              icon="edit"
              title="No pending claims"
              description="Claim requests from developers who are not the OnePass owner of an app will appear here for review."
            />
          ) : (
            <ul className="space-y-3">
              {claims.map((claim) => (
                <li key={claim.id}>
                  <Card className="p-4">
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{claim.appId}</code>
                          <Badge variant="warning">pending</Badge>
                        </p>
                        <p className="mt-1 text-[13px] text-muted-foreground">
                          {claim.requesterName ?? "Unnamed developer"}
                          {claim.requesterHashPrefix ? ` · requester ${claim.requesterHashPrefix}…` : ""}
                          {" · "}
                          {formatDate(claim.createdAt)}
                        </p>
                        {claim.note ? (
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{claim.note}</p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 gap-2">
                        {confirmClaimId === claim.id ? (
                          <>
                            <Button type="button" size="sm" onClick={() => void decideClaim(claim, "approve")}>
                              <Icon name="check" size={15} /> Confirm approve
                            </Button>
                            <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmClaimId(null)}>
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button type="button" size="sm" onClick={() => setConfirmClaimId(claim.id)}>
                              <Icon name="check" size={15} /> Approve
                            </Button>
                            <Button type="button" size="sm" variant="outline" onClick={() => void decideClaim(claim, "reject")}>
                              <Icon name="close" size={15} /> Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : tab === "category-requests" ? (
        <section className="space-y-4" aria-label="Category requests">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-2xl text-sm text-muted-foreground">
              Developers can pick any existing storefront category in Developer Studio. When they need a new one, their
              request lands here. Approving creates the category (when the slug is new) and assigns it to the
              requesting app’s listing immediately.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadAdminData()}>
              <Icon name="refresh" size={15} /> Refresh
            </Button>
          </div>
          {categoryRequests.length === 0 ? (
            <EmptyState
              icon="grid"
              title="No pending category requests"
              description="Requests from developers who need a missing category will appear here for review."
            />
          ) : (
            <ul className="space-y-3">
              {categoryRequests.map((request) => (
                <li key={request.id}>
                  <Card className="p-4">
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          {request.name}
                          <Badge variant="warning">pending</Badge>
                        </p>
                        <p className="mt-1 text-[13px] text-muted-foreground">
                          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{request.appId}</code>
                          {request.requesterName ? ` · ${request.requesterName}` : ""}
                          {request.requesterHashPrefix ? ` · requester ${request.requesterHashPrefix}…` : ""}
                          {" · "}
                          {formatDate(request.createdAt)}
                        </p>
                        {request.description ? (
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{request.description}</p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <Button type="button" size="sm" onClick={() => void decideCategoryRequest(request, "approve")}>
                          <Icon name="check" size={15} /> Approve
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => void decideCategoryRequest(request, "reject")}>
                          <Icon name="close" size={15} /> Reject
                        </Button>
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="space-y-4" aria-label="Reports">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{reports.length} report{reports.length === 1 ? "" : "s"} (newest first). Reporter identity is never shown — only a hashed ID is stored.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadAdminData()}>
              <Icon name="refresh" size={15} /> Refresh
            </Button>
          </div>
          {reports.length === 0 ? (
            <EmptyState icon="flag" title="No reports" description="User reports from app pages will appear here for review." />
          ) : (
            <ul className="space-y-3">
              {reports.map((report) => (
                <li key={report.id}>
                  <Card className="p-4">
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          {report.appName ?? report.appId ?? "Unknown app"}
                          <Badge variant={report.status === "resolved" ? "success" : report.status === "reviewing" ? "warning" : "destructive"}>
                            {report.status}
                          </Badge>
                        </p>
                        <p className="mt-0.5 text-[13px] text-muted-foreground">
                          {report.reason ?? "No reason"} · {formatDate(report.createdAt)}
                        </p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{report.details ?? ""}</p>
                      </div>
                      <label className="sr-only" htmlFor={`report-status-${report.id}`}>Status for report on {report.appName ?? "app"}</label>
                      <select
                        id={`report-status-${report.id}`}
                        value={report.status}
                        onChange={(e) => void setReportStatus(report, e.target.value)}
                        className={selectClass}
                      >
                        <option value="open">Open</option>
                        <option value="reviewing">Reviewing</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          <Separator />
          <p className="text-[13px] text-muted-foreground">
            Resolved a safety issue in the app itself? Suspend it from the OnePass Admin panel — the App Center
            listing follows OnePass status automatically.
          </p>
        </section>
      )}
    </div>
  );
}

/** Icon names used by the admin tabs (kept local to avoid a wide import). */
type IconNameForTab = "grid" | "star" | "list" | "edit" | "flag";
