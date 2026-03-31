import { describe, it, expect } from "vitest";
import { listSections } from "../src/tools/list-sections.js";

describe("listSections", () => {
  it("groups documents by section and returns sorted pages", () => {
    const documents = {
      "backend/overview": { title: "Backend Overview", section: "backend" },
      "backend/payments": { title: "Payment System", section: "backend" },
      "mobile/overview": { title: "Mobile App Overview", section: "mobile" },
      index: { title: "Home", section: "" },
    };

    const result = listSections(documents);
    expect(result.totalPages).toBe(4);
    expect(result.sections).toHaveLength(3);

    const rootSection = result.sections.find((s) => s.name === "");
    expect(rootSection.pages).toEqual([{ path: "index", title: "Home" }]);

    const backendSection = result.sections.find((s) => s.name === "backend");
    expect(backendSection.pages).toHaveLength(2);
    expect(backendSection.pages[0].path).toBe("backend/overview");
  });
});
