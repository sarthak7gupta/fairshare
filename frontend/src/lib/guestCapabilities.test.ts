import { describe, expect, it } from "vitest";
import { GUEST_CAPABILITIES, guestHas } from "./guestCapabilities";

describe("guestCapabilities", () => {
  it("enables core split math offline", () => {
    expect(guestHas("groups")).toBe(true);
    expect(guestHas("expensesCreate")).toBe(true);
    expect(guestHas("debtSimplification")).toBe(true);
    expect(guestHas("jsonExportImport")).toBe(true);
  });

  it("disables cloud-only surfaces", () => {
    expect(guestHas("analytics")).toBe(false);
    expect(guestHas("auditCsvExport")).toBe(false);
    expect(guestHas("friendBalancePages")).toBe(false);
    expect(guestHas("categorizerLexicon")).toBe(false);
  });

  it("documents known gap: no local expense edit path", () => {
    expect(guestHas("expensesEdit")).toBe(true);
  });
});
