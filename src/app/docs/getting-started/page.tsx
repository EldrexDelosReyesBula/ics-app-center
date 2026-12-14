import type { Metadata } from "next";
import { DocsLayout } from "@/components/docs/docs-layout";
import { MarkdownDoc } from "@/components/docs/markdown-doc";
import { loadDocMarkdown } from "@/lib/load-markdown";

export const metadata: Metadata = {
  title: "Getting started",
  description: "Browse, search, and understand listings in the ICS App Center.",
};

/** Guide body lives in content/docs/getting-started.md (Markdown). */
export default async function GettingStartedPage() {
  const source = await loadDocMarkdown("getting-started");
  return (
    <DocsLayout>
      <MarkdownDoc source={source} />
    </DocsLayout>
  );
}
