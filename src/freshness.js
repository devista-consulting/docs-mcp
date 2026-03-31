import { promises as fs } from "fs";
import path from "path";
import fg from "fast-glob";

export async function isIndexStale(config) {
  const indexPath = path.join(config.dataDir, "documents.json");

  try {
    const indexStat = await fs.stat(indexPath);
    const indexMtime = indexStat.mtimeMs;

    const files = await fg(config.include, {
      cwd: config.docs,
      ignore: config.exclude,
      absolute: true,
    });

    for (const file of files) {
      const stat = await fs.stat(file);
      if (stat.mtimeMs > indexMtime) {
        return true;
      }
    }

    return false;
  } catch {
    return true;
  }
}
