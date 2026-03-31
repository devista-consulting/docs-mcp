import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { isIndexStale } from "./freshness.js";
import { collectDocFiles, buildIndex, loadIndex } from "./indexer.js";
import { searchDocs } from "./tools/search-docs.js";
import { getPage } from "./tools/get-page.js";
import { listSections } from "./tools/list-sections.js";

async function ensureIndex(config) {
  const stale = config.reindex || await isIndexStale(config);

  if (stale) {
    console.error("Index is stale or missing, rebuilding...");
    const docs = await collectDocFiles(config.docs, config.include, config.exclude);
    await buildIndex(docs, config.dataDir);
    console.error(`Rebuilt index: ${docs.length} documents`);
  }

  return loadIndex(config.dataDir);
}

export async function startServer(config) {
  const { index, documents } = await ensureIndex(config);

  const server = new McpServer({
    name: config.name,
    version: "1.0.0",
  });

  server.registerTool(
    "search_docs",
    {
      description:
        "Full-text search across documentation. Returns ranked results with excerpts.",
      inputSchema: {
        query: z.string().describe("The search query"),
        limit: z
          .number()
          .optional()
          .default(5)
          .describe("Maximum number of results to return (default: 5)"),
      },
    },
    async ({ query, limit }) => {
      const results = searchDocs(index, documents, query, limit);
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
      };
    }
  );

  server.registerTool(
    "get_page",
    {
      description:
        "Retrieve the full content of a specific documentation page by its path.",
      inputSchema: {
        path: z
          .string()
          .describe("Page path relative to docs root (e.g. 'backend/payments')"),
      },
    },
    async ({ path: pagePath }) => {
      const result = getPage(documents, pagePath);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.registerTool(
    "list_sections",
    {
      description:
        "List all documentation sections and their pages.",
      inputSchema: {},
    },
    async () => {
      const result = listSections(documents);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
