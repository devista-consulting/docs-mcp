const EXCERPT_LENGTH = 200;

export function generateExcerpt(body, query) {
  const terms = query.toLowerCase().split(/\s+/);
  const lowerBody = body.toLowerCase();

  let firstIndex = -1;
  for (const term of terms) {
    const idx = lowerBody.indexOf(term);
    if (idx !== -1 && (firstIndex === -1 || idx < firstIndex)) {
      firstIndex = idx;
    }
  }

  if (firstIndex === -1) {
    return body.slice(0, EXCERPT_LENGTH).trim();
  }

  const start = Math.max(0, firstIndex - 80);
  const end = Math.min(body.length, firstIndex + EXCERPT_LENGTH - 80);
  const excerpt = body.slice(start, end).trim();

  return (start > 0 ? "..." : "") + excerpt + (end < body.length ? "..." : "");
}

export function searchDocs(index, documents, query, limit) {
  const rawResults = index.search(query, { limit, enrich: true });

  const seen = new Set();
  const results = [];

  for (const fieldResult of rawResults) {
    for (const item of fieldResult.result) {
      const docPath = typeof item === "object" ? item.id : item;
      if (seen.has(docPath)) continue;
      seen.add(docPath);

      const doc = documents[docPath];
      if (!doc) continue;

      results.push({
        path: docPath,
        title: doc.title,
        excerpt: generateExcerpt(doc.body, query),
      });

      if (results.length >= limit) break;
    }
    if (results.length >= limit) break;
  }

  return results;
}
