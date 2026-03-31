import { describe, it, expect } from "vitest";
import { promises as fs } from "fs";
import path from "path";
import os from "os";
import { isIndexStale } from "../src/freshness.js";

describe("isIndexStale", () => {
  it("returns true when index does not exist", async () => {
    const result = await isIndexStale({
      docs: "/nonexistent/docs",
      dataDir: "/nonexistent/data",
      include: ["**/*.md"],
      exclude: [],
    });
    expect(result).toBe(true);
  });

  it("returns true when a source file is newer than the index", async () => {
    const tmpDir = path.join(os.tmpdir(), `freshness-${Date.now()}`);
    const docsDir = path.join(tmpDir, "docs");
    const dataDir = path.join(tmpDir, "data");
    await fs.mkdir(docsDir, { recursive: true });
    await fs.mkdir(dataDir, { recursive: true });

    await fs.writeFile(path.join(dataDir, "documents.json"), "{}", "utf8");
    await new Promise((r) => setTimeout(r, 50));
    await fs.writeFile(path.join(docsDir, "test.md"), "# Test", "utf8");

    const result = await isIndexStale({
      docs: docsDir, dataDir, include: ["**/*.md"], exclude: [],
    });
    expect(result).toBe(true);

    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("returns false when index is newer than all source files", async () => {
    const tmpDir = path.join(os.tmpdir(), `freshness-${Date.now()}`);
    const docsDir = path.join(tmpDir, "docs");
    const dataDir = path.join(tmpDir, "data");
    await fs.mkdir(docsDir, { recursive: true });
    await fs.mkdir(dataDir, { recursive: true });

    await fs.writeFile(path.join(docsDir, "test.md"), "# Test", "utf8");
    await new Promise((r) => setTimeout(r, 50));
    await fs.writeFile(path.join(dataDir, "documents.json"), "{}", "utf8");

    const result = await isIndexStale({
      docs: docsDir, dataDir, include: ["**/*.md"], exclude: [],
    });
    expect(result).toBe(false);

    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("respects include/exclude patterns", async () => {
    const tmpDir = path.join(os.tmpdir(), `freshness-${Date.now()}`);
    const docsDir = path.join(tmpDir, "docs");
    const draftsDir = path.join(docsDir, "drafts");
    const dataDir = path.join(tmpDir, "data");
    await fs.mkdir(draftsDir, { recursive: true });
    await fs.mkdir(dataDir, { recursive: true });

    await fs.writeFile(path.join(docsDir, "old.md"), "# Old", "utf8");
    await new Promise((r) => setTimeout(r, 50));
    await fs.writeFile(path.join(dataDir, "documents.json"), "{}", "utf8");
    await new Promise((r) => setTimeout(r, 50));
    await fs.writeFile(path.join(draftsDir, "new.md"), "# New", "utf8");

    const result = await isIndexStale({
      docs: docsDir, dataDir, include: ["**/*.md"], exclude: ["**/drafts/**"],
    });
    expect(result).toBe(false);

    await fs.rm(tmpDir, { recursive: true, force: true });
  });
});
