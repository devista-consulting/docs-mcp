export function getPage(documents, pagePath) {
  const normalizedPath = pagePath.replace(/\/+$/, "");
  const doc = documents[normalizedPath];

  if (!doc) {
    return {
      error: `Page '${normalizedPath}' not found. Use list_sections to see available pages.`,
    };
  }

  return {
    path: normalizedPath,
    title: doc.title,
    description: doc.description,
    body: doc.body,
    section: doc.section,
    lastModified: doc.lastModified,
  };
}
