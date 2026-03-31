import { describe, it, expect } from "vitest";
import { searchDocs, generateExcerpt } from "../src/tools/search-docs.js";
import { createSearchIndex } from "../src/indexer.js";

describe("generateExcerpt", () => {
  it("extracts context around the first occurrence of query terms", () => {
    const body = "Lorem ipsum dolor sit amet. The payment system handles installment payments through Netopia. End of document.";
    const excerpt = generateExcerpt(body, "payment");
    expect(excerpt).toContain("payment");
    expect(excerpt.length).toBeLessThanOrEqual(250);
  });

  it("returns the start of the body when query is not found", () => {
    const body = "This is a document about the mobile application architecture.";
    const excerpt = generateExcerpt(body, "nonexistent");
    expect(excerpt).toContain("This is a document");
  });
});

describe("searchDocs", () => {
  it("returns ranked results matching the query", () => {
    const index = createSearchIndex();
    const documents = {
      "backend/payments": {
        title: "Payment System",
        description: "How payments work",
        body: "Netopia processes installment payments and RCA purchases.",
        section: "backend",
      },
      "mobile/overview": {
        title: "Mobile App Overview",
        description: "Ionic Angular mobile application",
        body: "The mobile app uses Ionic 6 with Angular 15.",
        section: "mobile",
      },
    };
    for (const [docPath, doc] of Object.entries(documents)) {
      index.add({ path: docPath, ...doc });
    }
    const results = searchDocs(index, documents, "payment", 5);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].path).toBe("backend/payments");
    expect(results[0].excerpt).toBeDefined();
  });

  it("returns empty array for no matches", () => {
    const index = createSearchIndex();
    const results = searchDocs(index, {}, "nonexistent", 5);
    expect(results).toEqual([]);
  });

  it("respects the limit parameter", () => {
    const index = createSearchIndex();
    const documents = {};
    for (let i = 0; i < 10; i++) {
      const doc = {
        path: `section/page-${i}`,
        title: `Page ${i} about payment`,
        description: "Payment related page",
        body: `Payment details for page ${i}.`,
        section: "section",
      };
      index.add(doc);
      documents[doc.path] = doc;
    }
    const results = searchDocs(index, documents, "payment", 3);
    expect(results.length).toBeLessThanOrEqual(3);
  });
});
