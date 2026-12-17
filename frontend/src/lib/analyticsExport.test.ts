import { describe, expect, it } from "vitest";
import { buildAnalyticsPrintDocument } from "./analyticsExport";

describe("buildAnalyticsPrintDocument", () => {
  it("includes totals and escapes HTML in labels", () => {
    const html = buildAnalyticsPrintDocument(
      {
        your_share_total: 1200,
        expense_count: 3,
        settlements_paid_inr: 500,
        settlements_received_inr: 200,
        category_breakdown: [{ category: "food", label: "Food & <drinks>", amount: 800 }],
        monthly_spend: [{ month: "2026-01", your_share: 400 }],
      },
      "INR",
      new Date("2026-01-15T10:00:00Z"),
    );
    expect(html).toContain("Food &amp; &lt;drinks&gt;");
    expect(html).toContain("₹1,200.00");
    expect(html).toContain("2026-01");
  });
});
