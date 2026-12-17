import { describe, expect, it } from "vitest";
import { normalizeExpenseDescription } from "./normalizeText";

describe("normalizeExpenseDescription", () => {
  it("trims whitespace", () => {
    expect(normalizeExpenseDescription("  Groceries  ")).toBe("Groceries");
  });

  it("strips accidental undefined prefix from JS coercion", () => {
    expect(normalizeExpenseDescription("undefinedTeam dinner")).toBe("Team dinner");
  });

  it("leaves literal word undefined when it is the whole description", () => {
    expect(normalizeExpenseDescription("undefined")).toBe("undefined");
  });

  it("coerces non-string input safely", () => {
    expect(normalizeExpenseDescription(null)).toBe("");
    expect(normalizeExpenseDescription(undefined)).toBe("");
  });
});
