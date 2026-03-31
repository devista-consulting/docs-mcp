# @devista/docs-mcp

A generic MCP server that provides full-text search over Markdown/MDX documentation folders. Point it at any docs directory and AI agents (Claude Code, etc.) can search, browse, and read your documentation.

## Quick Start

Add to your project's `.mcp.json`:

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

That's it. The server will index your docs on first start and auto-rebuild when files change.

## Configuration

### CLI Args

| Arg | Description |
|-----|-------------|
| `--docs <path>` | Path to documentation folder (required) |
| `--name <name>` | Server name shown in MCP clients (default: `docs-mcp`) |

### Config File

Create `.docs-mcp.json` in your project root for persistent settings:

```json
{
  "docs": "./src/content/docs",
  "include": ["**/*.md", "**/*.mdx"],
  "exclude": ["**/drafts/**"],
  "name": "my-project-docs"
}
```

CLI args override config file values. When using a config file, your `.mcp.json` simplifies to:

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

### Defaults

| Setting | Default |
|---------|---------|
| `include` | `["**/*.md", "**/*.mdx"]` |
| `exclude` | `["**/node_modules/**"]` |
| `name` | `docs-mcp` |

## Tools

### `search_docs`

Full-text search across all documentation pages.

- **query** (string, required) — The search query
- **limit** (number, optional, default: 5) — Max results

### `get_page`

Retrieve the full content of a specific page.

- **path** (string, required) — Page path relative to docs root (e.g. `backend/payments`)

### `list_sections`

List all documentation sections and their pages. No parameters.

## How It Works

1. On startup, the server checks if the search index needs rebuilding (compares file modification times)
2. If stale or missing, it parses all Markdown/MDX files, strips MDX syntax, and builds a [Flexsearch](https://github.com/nextapps-de/flexsearch) index
3. The index is stored in `.docs-mcp/` in your project root (add to `.gitignore`)
4. Three MCP tools are exposed over stdio transport

## Add to .gitignore

```
.docs-mcp/
```

## License

MIT
