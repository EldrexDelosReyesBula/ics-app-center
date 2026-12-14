import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Load a Markdown guide from content/docs/<slug>.md at render time.
 * Pages using this are statically prerendered, so file reads happen at
 * build time and the HTML ships with the deployment.
 */
export async function loadDocMarkdown(slug: string): Promise<string> {
  const filePath = path.join(process.cwd(), "content", "docs", `${slug}.md`);
  return readFile(filePath, "utf8");
}
