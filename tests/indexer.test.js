import { describe, it, expect } from "vitest";
import { promises as fs } from "fs";
import path from "path";
import os from "os";
import {
  parseDocFile,
  collectDocFiles,
  createSearchIndex,
  buildIndex,
  loadIndex,
} from "../src/indexer.js";

describe("parseDocFile", () => {
  it("extracts frontmatter and strips MDX syntax from body", () => {
    const raw = [
      "---",
      "title: Payment System",
      "description: How payments work",
      "---",
      "",
      "import { Aside } from '@astrojs/starlight/components';",
      "",
      "## Overview",
      "",
      "<Aside type=\"tip\">",
      "This is a tip.",
      "</Aside>",
      "",
      "The payment system handles transactions.",
    ].join("\n");

    const result = parseDocFile(raw, "backend/payments");

    expect(result.title).toBe("Payment System");
    expect(result.description).toBe("How payments work");
    expect(result.section).toBe("backend");
    expect(result.path).toBe("backend/payments");
    expect(result.body).not.toContain("import {");
    expect(result.body).not.toContain("<Aside");
    expect(result.body).not.toContain("</Aside>");
    expect(result.body).toContain("This is a tip.");
    expect(result.body).toContain("The payment system handles transactions.");
  });

  it("handles files without description in frontmatter", () => {
    const raw = "---\ntitle: Simple Page\n---\n\nSome content here.";
    const result = parseDocFile(raw, "getting-started/intro");
    expect(result.title).toBe("Simple Page");
    expect(result.description).toBe("");
    expect(result.section).toBe("getting-started");
  });

  it("handles root-level files with no section directory", () => {
    const raw = "---\ntitle: Home\n---\n\nWelcome.";
    const result = parseDocFile(raw, "index");
    expect(result.section).toBe("");
    expect(result.path).toBe("index");
  });
});

describe("collectDocFiles", () => {
  it("collects markdown files matching include patterns", async () => {
    const tmpDir = path.join(os.tmpdir(), `collect-${Date.now()}`);
    const backendDir = path.join(tmpDir, "backend");
    await fs.mkdir(backendDir, { recursive: true });

    await fs.writeFile(path.join(tmpDir, "index.md"), "---\ntitle: Home\n---\n\nWelcome.", "utf8");
    await fs.writeFile(path.join(backendDir, "overview.md"), "---\ntitle: Backend\n---\n\nBackend docs.", "utf8");
    await fs.writeFile(path.join(tmpDir, "notes.txt"), "not a doc file", "utf8");

    const docs = await collectDocFiles(tmpDir, ["**/*.md"], []);
    expect(docs).toHaveLength(2);
    const paths = docs.map((d) => d.path);
    expect(paths).toContain("index");
    expect(paths).toContain("backend/overview");

    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("respects exclude patterns", async () => {
    const tmpDir = path.join(os.tmpdir(), `collect-${Date.now()}`);
    const draftsDir = path.join(tmpDir, "drafts");
    await fs.mkdir(draftsDir, { recursive: true });

    await fs.writeFile(path.join(tmpDir, "index.md"), "---\ntitle: Home\n---\n\nWelcome.", "utf8");
    await fs.writeFile(path.join(draftsDir, "draft.md"), "---\ntitle: Draft\n---\n\nDraft.", "utf8");

    const docs = await collectDocFiles(tmpDir, ["**/*.md"], ["**/drafts/**"]);
    expect(docs).toHaveLength(1);
    expect(docs[0].path).toBe("index");

    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("includes lastModified for each doc", async () => {
    const tmpDir = path.join(os.tmpdir(), `collect-${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    await fs.writeFile(path.join(tmpDir, "page.md"), "---\ntitle: Page\n---\n\nContent.", "utf8");

    const docs = await collectDocFiles(tmpDir, ["**/*.md"], []);
    expect(docs[0].lastModified).toBeDefined();
    expect(new Date(docs[0].lastModified).getTime()).toBeGreaterThan(0);

    await fs.rm(tmpDir, { recursive: true, force: true });
  });
});

describe("buildIndex + loadIndex", () => {
  it("builds and loads a searchable index", async () => {
    const docs = [
      {
        path: "backend/payments",
        title: "Payment System",
        description: "How payments work",
        body: "Netopia processes installment payments and RCA purchases.",
        section: "backend",
        lastModified: "2026-03-28T10:00:00.000Z",
      },
      {
        path: "mobile/overview",
        title: "Mobile App Overview",
        description: "Ionic Angular mobile application",
        body: "The mobile app uses Ionic 6 with Angular 15.",
        section: "mobile",
        lastModified: "2026-03-27T10:00:00.000Z",
      },
    ];

    const outputDir = path.join(os.tmpdir(), `index-${Date.now()}`);
    await buildIndex(docs, outputDir);

    const documents = JSON.parse(
      await fs.readFile(path.join(outputDir, "documents.json"), "utf8")
    );
    expect(Object.keys(documents)).toHaveLength(2);
    expect(documents["backend/payments"].title).toBe("Payment System");

    const indexFiles = await fs.readdir(path.join(outputDir, "search-index"));
    expect(indexFiles.length).toBeGreaterThan(0);

    const { index, documents: loadedDocs } = await loadIndex(outputDir);
    expect(Object.keys(loadedDocs)).toHaveLength(2);
    const results = index.search("payment");
    expect(results.length).toBeGreaterThan(0);

    await fs.rm(outputDir, { recursive: true, force: true });
  });
});
