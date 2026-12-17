export {
  DEFAULT_CURRENCY,
  CURRENCY_OPTIONS,
  roundMoney,
  currencySymbol,
  formatMoney,
} from "@fairshare/core";

export function getSavedCurrency(): string {
  if (typeof window === "undefined") return "INR";
  return localStorage.getItem("fairshare_currency") || "INR";
}
