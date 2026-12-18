"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useSession } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import { createReport } from "@/lib/firestore";
import { cn } from "@/lib/utils";
import type { EnrichedApp } from "@/lib/types";

const REPORT_REASONS = [
  "Suspicious or unsafe behavior",
  "Misleading description",
  "Requests unnecessary permissions",
  "Impersonation or copyright issue",
  "Broken app or link",
  "Other",
] as const;

const selectClass =
  "flex h-11 w-full appearance-none rounded-xl border border-input bg-background px-4 py-2 text-[15px] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50";

const textareaClass =
  "flex min-h-28 w-full rounded-xl border border-input bg-background px-4 py-3 text-[15px] shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50";

/**
 * "Report app" — writes a create-only Firestore report (no PII beyond an
 * optional hashed reporter id when signed in). Admins review reports in
 * the App Center Admin console; nothing is sent to the app developer.
 */
export function ReportDialog({ app, className }: { app: EnrichedApp; className?: string }) {
  const session = useSession();
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const tooShort = details.trim().length < 10;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (tooShort || busy) return;
    setBusy(true);
    try {
      await createReport({
        appId: app.id,
        appName: app.name,
        reason,
        details: details.trim(),
        reporterHash: session.user?.userHash ?? null,
      });
      toast("Report sent. ICS admins will review it. Thank you.");
      setDetails("");
      setOpen(false);
    } catch (error) {
      toast(
        error instanceof Error
          ? `Could not send the report: ${error.message}`
          : "Could not send the report. Please try again later.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className={cn("text-muted-foreground hover:text-destructive", className)}>
          Report app
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <span aria-hidden="true" className="mx-auto -mt-1 h-1 w-10 rounded-full bg-border sm:hidden" />
        <DialogHeader>
          <DialogTitle>Report {app.name}</DialogTitle>
          <DialogDescription>
            Tell ICS admins what is wrong. Reports are stored in the App Center only and are not shared with the
            developer. Your report is not attached to your name.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-1.5">
            <label htmlFor="report-reason" className="text-sm font-medium">
              Reason
            </label>
            <select
              id="report-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={selectClass}
              disabled={busy}
            >
              {REPORT_REASONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="report-details" className="text-sm font-medium">
              Details
            </label>
            <textarea
              id="report-details"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="What happened? Include links or steps if you can."
              aria-describedby="report-details-hint"
              className={textareaClass}
              maxLength={2000}
              disabled={busy}
            />
            <p id="report-details-hint" className={cn("text-xs", tooShort ? "text-muted-foreground" : "text-emerald-600 dark:text-emerald-400")}>
              {details.trim().length}/2000 characters{tooShort ? " — add at least 10 characters" : ""}
            </p>
          </div>
          <DialogFooter className="gap-2 [&>*]:w-full sm:[&>*]:w-auto">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || tooShort}>
              {busy ? "Sending…" : "Send report"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
