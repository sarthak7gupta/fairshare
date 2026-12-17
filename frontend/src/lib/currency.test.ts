import { beforeEach, describe, expect, it } from "vitest";
import { CURRENCY_OPTIONS, DEFAULT_CURRENCY, currencySymbol, getSavedCurrency } from "./currency";

describe("currency", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("defaults to INR", () => {
    expect(DEFAULT_CURRENCY).toBe("INR");
    expect(getSavedCurrency()).toBe("INR");
  });

  it("reads saved currency from localStorage", () => {
    localStorage.setItem("fairshare_currency", "USD");
    expect(getSavedCurrency()).toBe("USD");
  });

  it("exposes a broad ISO dropdown list from core", () => {
    expect(CURRENCY_OPTIONS.length).toBeGreaterThanOrEqual(30);
    expect(CURRENCY_OPTIONS.some((c) => c.code === "SGD")).toBe(true);
    expect(CURRENCY_OPTIONS.every((c) => c.code && c.name && c.symbol)).toBe(true);
  });

  it("maps symbols for common codes", () => {
    expect(currencySymbol("INR")).toBe("₹");
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("EUR")).toBe("€");
  });
});
