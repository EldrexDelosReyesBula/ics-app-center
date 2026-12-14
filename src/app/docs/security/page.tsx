import type { Metadata } from "next";
import { DocsLayout } from "@/components/docs/docs-layout";
import { MarkdownDoc } from "@/components/docs/markdown-doc";
import { loadDocMarkdown } from "@/lib/load-markdown";

export const metadata: Metadata = {
  title: "Security & privacy",
  description: "Where every piece of data lives, how tokens and hashes are handled, and how Firestore rules protect the store.",
};

/** Guide body lives in content/docs/security.md (Markdown). */
export default async function SecurityPage() {
  const source = await loadDocMarkdown("security");
  return (
    <DocsLayout>
      <MarkdownDoc source={source} />
    </DocsLayout>
  );
}
