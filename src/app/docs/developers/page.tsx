import type { Metadata } from "next";
import { DocsLayout } from "@/components/docs/docs-layout";
import { MarkdownDoc } from "@/components/docs/markdown-doc";
import { loadDocMarkdown } from "@/lib/load-markdown";

export const metadata: Metadata = {
  title: "For developers",
  description: "Publish in OnePass, register the App Center callback, declare scopes well, and wire MCP webhooks.",
};

/** Guide body lives in content/docs/developers.md (Markdown). */
export default async function DevelopersPage() {
  const source = await loadDocMarkdown("developers");
  return (
    <DocsLayout>
      <MarkdownDoc source={source} />
    </DocsLayout>
  );
}
