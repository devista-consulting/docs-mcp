export function listSections(documents) {
  const sectionMap = new Map();

  for (const [docPath, doc] of Object.entries(documents)) {
    const section = doc.section || "";
    if (!sectionMap.has(section)) {
      sectionMap.set(section, []);
    }
    sectionMap.get(section).push({ path: docPath, title: doc.title });
  }

  for (const pages of sectionMap.values()) {
    pages.sort((a, b) => a.path.localeCompare(b.path));
  }

  const sortedSections = [...sectionMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, pages]) => ({ name, pages }));

  const totalPages = Object.keys(documents).length;

  return { sections: sortedSections, totalPages };
}
