import type { Metadata } from "next";
import { DocsLayout } from "@/components/docs/docs-layout";
import { MarkdownDoc } from "@/components/docs/markdown-doc";
import { loadDocMarkdown } from "@/lib/load-markdown";

export const metadata: Metadata = {
  title: "For admins",
  description: "Manage categories, featured apps, listing overrides, and reports in the App Center admin console.",
};

/** Guide body lives in content/docs/admin-guide.md (Markdown). */
export default async function AdminGuidePage() {
  const source = await loadDocMarkdown("admin-guide");
  return (
    <DocsLayout>
      <MarkdownDoc source={source} />
    </DocsLayout>
  );
}
