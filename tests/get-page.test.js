import { describe, it, expect } from "vitest";
import { getPage } from "../src/tools/get-page.js";

const documents = {
  "backend/payments": {
    title: "Payment System",
    description: "How payments work",
    body: "The payment system handles installment payments.",
    section: "backend",
    lastModified: "2026-03-28T10:00:00.000Z",
  },
};

describe("getPage", () => {
  it("returns the full document for a valid path", () => {
    const result = getPage(documents, "backend/payments");
    expect(result).toEqual({
      path: "backend/payments",
      title: "Payment System",
      description: "How payments work",
      body: "The payment system handles installment payments.",
      section: "backend",
      lastModified: "2026-03-28T10:00:00.000Z",
    });
  });

  it("returns an error for a nonexistent path", () => {
    const result = getPage(documents, "backend/nonexistent");
    expect(result.error).toContain("not found");
  });

  it("strips trailing slashes from path", () => {
    const result = getPage(documents, "backend/payments/");
    expect(result.title).toBe("Payment System");
  });
});
