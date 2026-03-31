# @devista/docs-mcp — Design Spec

**Date:** 2026-03-31
**Status:** Approved
**Scope:** A generic, distributable MCP server that provides full-text search over any Markdown/MDX documentation folder.

---

## 1. Problem Statement

Teams need a way to expose project documentation to AI agents (Claude Code, etc.) via MCP. The campion-docs project proved the concept with a project-specific implementation. This package generalizes that into a reusable npm package that any team can add to any project by pointing it at a docs folder.

## 2. Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Package name | `@devista/docs-mcp` | Scoped to devista org on npm |
| Distribution | Public npm package | `npx @devista/docs-mcp` — zero local setup |
| Config | CLI args + `.docs-mcp.json` | CLI args override config file; config file for persistent settings |
| Index storage | `<cwd>/.docs-mcp/` | Predictable, gitignore-able, survives reboots |
| File matching | Configurable include/exclude globs | Flexible for different doc structures |
| Search engine | Flexsearch | Fast, lightweight, scales well |
| Transport | stdio | Standard for local MCP servers |
| Freshness check | On startup, auto-rebuild if stale | No manual rebuild step needed |

## 3. Usage

### With CLI args

`.mcp.json`:
```json
{
  "mcpServers": {
    "docs": {
      "command": "npx",
      "args": ["-y", "@devista/docs-mcp", "--docs", "./docs"]
    }
  }
}
```

### With config file

`.docs-mcp.json` in project root:
```json
{
  "docs": "./src/content/docs",
  "include": ["**/*.md", "**/*.mdx"],
  "exclude": ["**/drafts/**"],
  "name": "my-project-docs"
}
```

`.mcp.json`:
```json
{
  "mcpServers": {
    "docs": {
      "command": "npx",
      "args": ["-y", "@devista/docs-mcp"]
    }
  }
}
```

CLI args override config file values.

## 4. File Structure

```
docs-mcp/
├── bin/
│   └── docs-mcp.js           # CLI entry point (parses args, loads config, starts server)
├── src/
│   ├── server.js              # MCP server setup (tool registration, stdio transport)
│   ├── config.js              # Load + merge config file and CLI args
│   ├── indexer.js             # Parse docs, build/load Flexsearch index
│   ├── freshness.js           # mtime comparison, auto-rebuild trigger
│   └── tools/
│       ├── search-docs.js     # search_docs tool
│       ├── get-page.js        # get_page tool
│       └── list-sections.js   # list_sections tool
├── tests/
│   ├── config.test.js
│   ├── indexer.test.js
│   ├── freshness.test.js
│   ├── search-docs.test.js
│   ├── get-page.test.js
│   ├── list-sections.test.js
│   └── integration.test.js
├── package.json               # bin entry, npm publish config
├── .docs-mcp.json.example     # Example config file for users
├── README.md
└── LICENSE
```

## 5. Dependencies

| Package | Purpose |
|---|---|
| `@modelcontextprotocol/sdk` | MCP server SDK (stdio transport, tool registration) |
| `flexsearch` | Full-text search engine |
| `gray-matter` | Parses YAML frontmatter from Markdown/MDX files |
| `zod` | Input schema validation for MCP tools |
| `fast-glob` | Glob pattern matching for include/exclude |

Dev dependencies: `vitest`

## 6. package.json Key Fields

```json
{
  "name": "@devista/docs-mcp",
  "version": "1.0.0",
  "type": "module",
  "bin": {
    "docs-mcp": "./bin/docs-mcp.js"
  },
  "files": ["bin/", "src/"],
  "publishConfig": {
    "access": "public"
  }
}
```

The `bin` entry enables `npx @devista/docs-mcp`. The `files` array keeps the published package small.

## 7. Config Resolution

Priority order (highest to lowest):

1. CLI args — `--docs`, `--name`
2. Config file — `.docs-mcp.json` in cwd
3. Defaults

Resolved config shape:
```json
{
  "docs": "/absolute/path/to/docs",
  "include": ["**/*.md", "**/*.mdx"],
  "exclude": ["**/node_modules/**"],
  "name": "docs-mcp",
  "dataDir": "/absolute/path/to/.docs-mcp"
}
```

### Validation

- `docs` is required — clear error if missing from both CLI and config file
- `docs` path is resolved relative to `cwd` (whether from CLI or config file)
- `docs` path must exist and be a directory
- `include`/`exclude` must be arrays of strings if provided
- `dataDir` is always `<cwd>/.docs-mcp/` — not configurable

## 8. Tool Definitions

### 8.1 `search_docs`

Full-text search across all documentation pages.

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `query` | string | yes | — | The search query |
| `limit` | number | no | 5 | Max results to return |

Returns: `[{ path, title, excerpt }]`

Flexsearch configuration:
- Document index with fields: `title` (resolution 9), `description` (resolution 7), `body` (resolution 5)
- Tokenizer: `forward`

### 8.2 `get_page`

Retrieve full content of a specific documentation page.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `path` | string | yes | Page path relative to docs root |

Returns: `{ path, title, description, body, section, lastModified }`

### 8.3 `list_sections`

List all documentation sections and their pages. No parameters.

Returns: `{ sections: [{ name, pages: [{ path, title }] }], totalPages }`

## 9. Startup Flow

```
bin/docs-mcp.js
  → parse CLI args (process.argv)
  → load .docs-mcp.json if it exists
  → merge: CLI args > config file > defaults
  → validate: docs path exists and is a directory
  → freshness check (.docs-mcp/documents.json vs source files)
    → stale or missing? rebuild index
    → fresh? load existing index
  → register 3 tools on MCP server
  → connect stdio transport
  → ready
```

## 10. Index Build Process

Same as campion-docs version, but parameterized:

1. Use `fast-glob` with `include`/`exclude` patterns to find doc files in the `docs` directory
2. For each file:
   - Parse frontmatter with `gray-matter`
   - Strip MDX syntax (imports, JSX tags)
   - Derive `section` from first directory segment
   - Get `lastModified` from file mtime
3. Build Flexsearch document index → export chunks to `<cwd>/.docs-mcp/search-index/`
4. Build document store → write to `<cwd>/.docs-mcp/documents.json`

## 11. Freshness Check

On startup:

1. Check if `.docs-mcp/documents.json` exists → if not, rebuild
2. Get mtime of `documents.json`
3. Find max mtime across all matched source files (using include/exclude patterns)
4. If max source mtime > index mtime → rebuild
5. Otherwise → load existing index

## 12. Error Handling

- **Missing `docs` config:** Exit 1 with message: "Error: --docs path is required. Provide it via CLI arg or .docs-mcp.json"
- **Docs path doesn't exist:** Exit 1 with message: "Error: docs path '<path>' does not exist or is not a directory"
- **Unparseable file:** Warn on stderr, skip the file
- **Invalid tool input:** Structured error response with guidance

## 13. Explicit Non-Goals

- No HTTP server — stdio only
- No file watching — freshness check only on startup
- No write capabilities
- No semantic/vector search
- No authentication
- No support for non-Markdown formats (RST, AsciiDoc, etc.)
