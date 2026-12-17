import { describe, expect, it } from "vitest";
import {
  matchesActivitySearch,
  matchesExpenseSearch,
  normalizeForSearch,
} from "@fairshare/core";

describe("searchNormalize", () => {
  it("normalizes case and punctuation", () => {
    expect(normalizeForSearch("Chai-Pani!")).toBe("chai pani");
  });

  it("matches expense description and notes", () => {
    expect(matchesExpenseSearch("Rapido ride", "office commute", "rapido")).toBe(true);
    expect(matchesExpenseSearch("Groceries", undefined, "zomato")).toBe(false);
  });

  it("matches activity summary and state", () => {
    expect(
      matchesActivitySearch(
        {
          summary: "You added dinner",
          new_state: { description: "Dinner at Social", notes: "split equal" },
        },
        "social",
      ),
    ).toBe(true);
  });
});
