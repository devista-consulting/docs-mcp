import { describe, it, expect } from "vitest";
import { promises as fs } from "fs";
import path from "path";
import os from "os";
import { parseCliArgs, loadConfigFile, resolveConfig } from "../src/config.js";

describe("parseCliArgs", () => {
  it("parses --docs flag", () => {
    const result = parseCliArgs(["node", "docs-mcp", "--docs", "./my-docs"]);
    expect(result.docs).toBe("./my-docs");
  });

  it("parses --name flag", () => {
    const result = parseCliArgs(["node", "docs-mcp", "--name", "my-server"]);
    expect(result.name).toBe("my-server");
  });

  it("parses both flags together", () => {
    const result = parseCliArgs([
      "node", "docs-mcp", "--docs", "./docs", "--name", "test",
    ]);
    expect(result.docs).toBe("./docs");
    expect(result.name).toBe("test");
  });

  it("returns empty object when no flags provided", () => {
    const result = parseCliArgs(["node", "docs-mcp"]);
    expect(result).toEqual({});
  });

  it("parses --reindex flag", () => {
    const result = parseCliArgs(["node", "docs-mcp", "--docs", "./docs", "--reindex"]);
    expect(result.reindex).toBe(true);
  });
});

describe("loadConfigFile", () => {
  it("loads .docs-mcp.json from the given directory", async () => {
    const tmpDir = path.join(os.tmpdir(), `config-test-${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    await fs.writeFile(
      path.join(tmpDir, ".docs-mcp.json"),
      JSON.stringify({ docs: "./src/docs", name: "my-docs" }),
      "utf8"
    );

    const result = await loadConfigFile(tmpDir);
    expect(result.docs).toBe("./src/docs");
    expect(result.name).toBe("my-docs");

    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("returns empty object when config file does not exist", async () => {
    const result = await loadConfigFile("/nonexistent/path");
    expect(result).toEqual({});
  });

  it("loads include and exclude arrays", async () => {
    const tmpDir = path.join(os.tmpdir(), `config-test-${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    await fs.writeFile(
      path.join(tmpDir, ".docs-mcp.json"),
      JSON.stringify({
        docs: "./docs",
        include: ["**/*.md"],
        exclude: ["**/drafts/**"],
      }),
      "utf8"
    );

    const result = await loadConfigFile(tmpDir);
    expect(result.include).toEqual(["**/*.md"]);
    expect(result.exclude).toEqual(["**/drafts/**"]);

    await fs.rm(tmpDir, { recursive: true, force: true });
  });
});

describe("resolveConfig", () => {
  it("merges CLI args over config file over defaults", () => {
    const cwd = "/projects/my-app";
    const fileConfig = { docs: "./file-docs", name: "from-file" };
    const cliArgs = { docs: "./cli-docs" };

    const result = resolveConfig(cliArgs, fileConfig, cwd);

    expect(result.docs).toBe(path.resolve(cwd, "./cli-docs"));
    expect(result.name).toBe("from-file");
    expect(result.dataDir).toBe(path.join(cwd, ".docs-mcp"));
  });

  it("applies defaults when no config provided", () => {
    const cwd = "/projects/my-app";
    const result = resolveConfig({}, { docs: "./docs" }, cwd);

    expect(result.include).toEqual(["**/*.md", "**/*.mdx"]);
    expect(result.exclude).toEqual(["**/node_modules/**"]);
    expect(result.name).toBe("docs-mcp");
  });

  it("throws when docs is not provided anywhere", () => {
    expect(() => resolveConfig({}, {}, "/some/cwd")).toThrow(
      "--docs path is required"
    );
  });
});
