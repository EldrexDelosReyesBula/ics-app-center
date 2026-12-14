import type { Metadata } from "next";
import { DocsLayout } from "@/components/docs/docs-layout";
import { MarkdownDoc } from "@/components/docs/markdown-doc";
import { loadDocMarkdown } from "@/lib/load-markdown";

export const metadata: Metadata = {
  title: "MCP server",
  description: "Set up the official OnePass MCP server (@icsnpc/onepass-mcp) with a Personal Access Token for AI agents.",
};

/** Guide body lives in content/docs/mcp.md (Markdown). */
export default async function McpPage() {
  const source = await loadDocMarkdown("mcp");
  return (
    <DocsLayout>
      <MarkdownDoc source={source} />
    </DocsLayout>
  );
}
