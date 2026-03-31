import matter from "gray-matter";
import { promises as fs } from "fs";
import path from "path";
import { Document } from "flexsearch";
import fg from "fast-glob";

export function parseDocFile(rawContent, relativePath) {
  const { data: frontmatter, content } = matter(rawContent);

  const body = stripMdxSyntax(content);
  const section = relativePath.includes("/")
    ? relativePath.split("/")[0]
    : "";

  return {
    path: relativePath,
    title: frontmatter.title || "",
    description: frontmatter.description || "",
    body: body.trim(),
    section,
  };
}

function stripMdxSyntax(content) {
  return content
    .replace(/^import\s+.*$/gm, "")
    .replace(/<[A-Z][A-Za-z]*(?:\s[^>]*)?\/?>/g, "")
    .replace(/<\/[A-Z][A-Za-z]*>/g, "")
    .replace(/\n{3,}/g, "\n\n");
}

export async function collectDocFiles(docsDir, include, exclude) {
  const files = await fg(include, {
    cwd: docsDir,
    ignore: exclude,
    absolute: false,
  });

  const docs = [];
  for (const file of files.sort()) {
    const fullPath = path.join(docsDir, file);
    try {
      const rawContent = await fs.readFile(fullPath, "utf8");
      const stat = await fs.stat(fullPath);
      const pathWithoutExt = file.replace(/\.(mdx?|md)$/, "");
      const doc = parseDocFile(rawContent, pathWithoutExt);
      docs.push({ ...doc, lastModified: stat.mtime.toISOString() });
    } catch (err) {
      console.error(`Warning: skipping ${file}: ${err.message}`);
    }
  }

  return docs;
}

export function createSearchIndex() {
  return new Document({
    tokenize: "forward",
    document: {
      id: "path",
      index: [
        { field: "title", resolution: 9 },
        { field: "description", resolution: 7 },
        { field: "body", resolution: 5 },
      ],
      store: ["title", "description", "section"],
    },
  });
}

export async function buildIndex(docs, outputDir) {
  const index = createSearchIndex();

  const documentStore = {};
  for (const doc of docs) {
    index.add(doc);
    documentStore[doc.path] = {
      title: doc.title,
      description: doc.description,
      body: doc.body,
      section: doc.section,
      lastModified: doc.lastModified,
    };
  }

  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(
    path.join(outputDir, "documents.json"),
    JSON.stringify(documentStore, null, 2),
    "utf8"
  );

  const indexDir = path.join(outputDir, "search-index");
  await fs.mkdir(indexDir, { recursive: true });
  await index.export(async (key, data) => {
    if (data !== undefined && data !== null) {
      await fs.writeFile(
        path.join(indexDir, key.toString()),
        typeof data === "string" ? data : JSON.stringify(data),
        "utf8"
      );
    }
  });

  return { documentCount: docs.length };
}

export async function loadIndex(dataDir) {
  const documentsPath = path.join(dataDir, "documents.json");
  const documents = JSON.parse(await fs.readFile(documentsPath, "utf8"));

  const index = createSearchIndex();
  const indexDir = path.join(dataDir, "search-index");
  const files = await fs.readdir(indexDir);
  for (const file of files) {
    const data = await fs.readFile(path.join(indexDir, file), "utf8");
    index.import(file, data);
  }

  return { index, documents };
}
