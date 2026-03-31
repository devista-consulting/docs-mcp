import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { promises as fs } from "fs";
import path from "path";
import os from "os";
import { parseCliArgs, loadConfigFile, resolveConfig } from "../src/config.js";
import { collectDocFiles, buildIndex, loadIndex } from "../src/indexer.js";
import { isIndexStale } from "../src/freshness.js";
import { searchDocs } from "../src/tools/search-docs.js";
import { getPage } from "../src/tools/get-page.js";
import { listSections } from "../src/tools/list-sections.js";

describe("Integration: full round trip", () => {
  const tmpDir = path.join(os.tmpdir(), `docs-mcp-integration-${Date.now()}`);
  const docsDir = path.join(tmpDir, "docs");
  const dataDir = path.join(tmpDir, ".docs-mcp");
  let index;
  let documents;

  beforeAll(async () => {
    const backendDir = path.join(docsDir, "backend");
    const mobileDir = path.join(docsDir, "mobile");
    await fs.mkdir(backendDir, { recursive: true });
    await fs.mkdir(mobileDir, { recursive: true });

    await fs.writeFile(
      path.join(docsDir, "index.mdx"),
      [
        "---",
        "title: Home",
        "description: Project documentation",
        "---",
        "",
        "import { Card } from './components';",
        "",
        "<Card>",
        "Welcome to the docs.",
        "</Card>",
      ].join("\n"),
      "utf8"
    );

    await fs.writeFile(
      path.join(backendDir, "payments.md"),
      [
        "---",
        "title: Payment System",
        "description: How payments are processed",
        "---",
        "",
        "The payment system handles installment payments through Netopia.",
      ].join("\n"),
      "utf8"
    );

    await fs.writeFile(
      path.join(mobileDir, "overview.md"),
      [
        "---",
        "title: Mobile App",
        "description: Ionic Angular mobile application",
        "---",
        "",
        "The mobile app uses Ionic 6 with Angular 15 and Capacitor 7.",
      ].join("\n"),
      "utf8"
    );

    const docs = await collectDocFiles(docsDir, ["**/*.md", "**/*.mdx"], []);
    await buildIndex(docs, dataDir);
    const loaded = await loadIndex(dataDir);
    index = loaded.index;
    documents = loaded.documents;
  });

  afterAll(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("config resolves correctly from CLI args", () => {
    const config = resolveConfig({ docs: "./docs" }, {}, tmpDir);
    expect(config.docs).toBe(path.join(tmpDir, "docs"));
    expect(config.dataDir).toBe(path.join(tmpDir, ".docs-mcp"));
    expect(config.name).toBe("docs-mcp");
  });

  it("config resolves correctly from config file", async () => {
    await fs.writeFile(
      path.join(tmpDir, ".docs-mcp.json"),
      JSON.stringify({ docs: "./docs", name: "test-docs" }),
      "utf8"
    );
    const fileConfig = await loadConfigFile(tmpDir);
    const config = resolveConfig({}, fileConfig, tmpDir);
    expect(config.name).toBe("test-docs");
    expect(config.docs).toBe(path.join(tmpDir, "docs"));
  });

  it("collects all 3 doc files", () => {
    expect(Object.keys(documents)).toHaveLength(3);
  });

  it("search_docs finds payment-related documents", () => {
    const results = searchDocs(index, documents, "payment", 5);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].path).toBe("backend/payments");
  });

  it("search_docs finds mobile-related documents", () => {
    const results = searchDocs(index, documents, "Ionic", 5);
    expect(results.length).toBeGreaterThan(0);
    const paths = results.map((r) => r.path);
    expect(paths).toContain("mobile/overview");
  });

  it("get_page returns full content with MDX stripped", () => {
    const result = getPage(documents, "index");
    expect(result.title).toBe("Home");
    expect(result.body).toContain("Welcome to the docs.");
    expect(result.body).not.toContain("import {");
    expect(result.body).not.toContain("<Card>");
  });

  it("get_page returns error for missing page", () => {
    const result = getPage(documents, "nonexistent");
    expect(result.error).toBeDefined();
  });

  it("list_sections groups documents correctly", () => {
    const result = listSections(documents);
    expect(result.totalPages).toBe(3);
    const names = result.sections.map((s) => s.name);
    expect(names).toContain("backend");
    expect(names).toContain("mobile");
  });

  it("freshness check detects stale index", async () => {
    await new Promise((r) => setTimeout(r, 50));
    await fs.writeFile(
      path.join(docsDir, "new-page.md"),
      "---\ntitle: New\n---\n\nNew page.",
      "utf8"
    );

    const stale = await isIndexStale({
      docs: docsDir,
      dataDir,
      include: ["**/*.md", "**/*.mdx"],
      exclude: [],
    });
    expect(stale).toBe(true);
  });
});
