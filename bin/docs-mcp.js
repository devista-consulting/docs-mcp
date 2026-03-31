#!/usr/bin/env node

import { promises as fs } from "fs";
import { parseCliArgs, loadConfigFile, resolveConfig } from "../src/config.js";
import { startServer } from "../src/server.js";

async function main() {
  const cwd = process.cwd();
  const cliArgs = parseCliArgs(process.argv);
  const fileConfig = await loadConfigFile(cwd);

  let config;
  try {
    config = resolveConfig(cliArgs, fileConfig, cwd);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }

  // Validate docs path exists
  try {
    const stat = await fs.stat(config.docs);
    if (!stat.isDirectory()) {
      console.error(`Error: docs path '${config.docs}' is not a directory`);
      process.exit(1);
    }
  } catch {
    console.error(
      `Error: docs path '${config.docs}' does not exist or is not a directory`
    );
    process.exit(1);
  }

  await startServer(config);
}

main().catch((err) => {
  console.error("docs-mcp failed to start:", err);
  process.exit(1);
});
