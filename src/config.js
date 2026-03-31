import { promises as fs } from "fs";
import path from "path";

const DEFAULTS = {
  include: ["**/*.md", "**/*.mdx"],
  exclude: ["**/node_modules/**"],
  name: "docs-mcp",
};

export function parseCliArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--docs" && argv[i + 1]) {
      args.docs = argv[++i];
    } else if (argv[i] === "--name" && argv[i + 1]) {
      args.name = argv[++i];
    } else if (argv[i] === "--reindex") {
      args.reindex = true;
    }
  }
  return args;
}

export async function loadConfigFile(cwd) {
  try {
    const configPath = path.join(cwd, ".docs-mcp.json");
    const raw = await fs.readFile(configPath, "utf8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function resolveConfig(cliArgs, fileConfig, cwd) {
  const docs = cliArgs.docs || fileConfig.docs;
  if (!docs) {
    throw new Error(
      "--docs path is required. Provide it via CLI arg or .docs-mcp.json"
    );
  }

  return {
    docs: path.resolve(cwd, docs),
    include: cliArgs.include || fileConfig.include || DEFAULTS.include,
    exclude: cliArgs.exclude || fileConfig.exclude || DEFAULTS.exclude,
    name: cliArgs.name || fileConfig.name || DEFAULTS.name,
    dataDir: path.join(cwd, ".docs-mcp"),
    reindex: cliArgs.reindex || false,
  };
}
