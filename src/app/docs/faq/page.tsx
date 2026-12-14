import type { Metadata } from "next";
import { DocsLayout } from "@/components/docs/docs-layout";
import { MarkdownDoc } from "@/components/docs/markdown-doc";
import { loadDocMarkdown } from "@/lib/load-markdown";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Frequently asked questions about browsing, connecting, publishing, and administering the ICS App Center.",
};

/** Guide body lives in content/docs/faq.md (Markdown). */
export default async function FaqPage() {
  const source = await loadDocMarkdown("faq");
  return (
    <DocsLayout>
      <MarkdownDoc source={source} />
    </DocsLayout>
  );
}
