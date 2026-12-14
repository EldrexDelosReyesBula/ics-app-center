import type { Metadata } from "next";
import { DocsLayout } from "@/components/docs/docs-layout";
import { MarkdownDoc } from "@/components/docs/markdown-doc";
import { loadDocMarkdown } from "@/lib/load-markdown";

export const metadata: Metadata = {
  title: "Connecting apps",
  description: "Embedded consent, what happens to tokens, and how to manage or revoke connections.",
};

/** Guide body lives in content/docs/connecting-apps.md (Markdown). */
export default async function ConnectingAppsPage() {
  const source = await loadDocMarkdown("connecting-apps");
  return (
    <DocsLayout>
      <MarkdownDoc source={source} />
    </DocsLayout>
  );
}
