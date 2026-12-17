import { currencySymbol, formatMoney } from "./currency";
import type { Language } from "./i18n";
import { netBalancePhrase } from "./moneyPhrase";
import {
  computeUserNetBalanceInGroup,
  computeUserNetBalanceInGroupByCurrency,
  mergeBalancesByCurrency,
  roundMoney,
} from "@fairshare/core";

export {
  computeUserNetBalanceInGroup,
  computeUserNetBalanceInGroupByCurrency,
  mergeBalancesByCurrency,
};

function joinNatural(parts: string[]): string {
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

function formatAmount(abs: number): string {
  const fixed = abs.toFixed(2);
  if (fixed.endsWith(".00")) return String(Math.round(abs));
  if (fixed.endsWith("0")) return fixed.slice(0, -1);
  return fixed;
}

export function formatNetBalanceLabel(
  byCurrency: Record<string, number>,
  defaultCurrency = "INR",
  lang: Language = "en",
): { text: string; className: string } {
  if (lang === "hi" || lang === "ta" || lang === "te") {
    return netBalancePhrase(byCurrency, lang, defaultCurrency);
  }

  const entries = Object.entries(byCurrency).filter(([, n]) => Math.abs(n) >= 0.005);
  if (entries.length === 0) {
    return { text: "settled up", className: "text-[var(--md-muted)]" };
  }

  if (entries.length === 1) {
    const [cur, balance] = entries[0];
    const money = formatMoney(Math.abs(balance), cur || defaultCurrency);
    if (balance > 0.005) {
      return {
        text: `you are owed ${money}`,
        className: "text-[var(--md-green)]",
      };
    }
    return {
      text: `you owe ${money}`,
      className: "text-[var(--md-crimson,#e11d48)]",
    };
  }

  const oweParts: string[] = [];
  const owedParts: string[] = [];
  for (const [cur, net] of entries) {
    const chunk = `${cur} ${formatAmount(Math.abs(net))}`;
    if (net < 0) oweParts.push(chunk);
    else owedParts.push(chunk);
  }

  const segments: string[] = [];
  if (oweParts.length) segments.push(`you owe ${joinNatural(oweParts)}`);
  if (owedParts.length) segments.push(`you are owed ${joinNatural(owedParts)}`);

  const hasOwe = oweParts.length > 0;
  const hasOwed = owedParts.length > 0;
  let className = "text-[var(--md-muted)]";
  if (hasOwe && !hasOwed) className = "text-[var(--md-crimson,#e11d48)]";
  else if (hasOwed && !hasOwe) className = "text-[var(--md-green)]";
  else className = "text-[var(--md-ink)]";

  return { text: segments.join("; "), className };
}

/** Member row in a group (not necessarily the current user). */
export function formatMemberNetBalanceLabel(
  byCurrency: Record<string, number>,
  defaultCurrency = "INR"
): { text: string; tone: "muted" | "credit" | "debt" | "mixed" } {
  const entries = Object.entries(byCurrency).filter(([, n]) => Math.abs(n) >= 0.005);
  if (entries.length === 0) {
    return { text: "settled in group", tone: "muted" };
  }

  if (entries.length === 1) {
    const [cur, net] = entries[0];
    const sym = currencySymbol(cur || defaultCurrency);
    if (net > 0) return { text: `gets back ${sym}${net.toFixed(2)}`, tone: "credit" };
    return { text: `owes ${sym}${Math.abs(net).toFixed(2)}`, tone: "debt" };
  }

  const oweParts: string[] = [];
  const owedParts: string[] = [];
  for (const [cur, net] of entries) {
    const chunk = `${cur} ${formatAmount(Math.abs(net))}`;
    if (net < 0) oweParts.push(chunk);
    else owedParts.push(chunk);
  }

  const segments: string[] = [];
  if (oweParts.length) segments.push(`owes ${joinNatural(oweParts)}`);
  if (owedParts.length) segments.push(`gets back ${joinNatural(owedParts)}`);

  const hasOwe = oweParts.length > 0;
  const hasOwed = owedParts.length > 0;
  let tone: "muted" | "credit" | "debt" | "mixed" = "mixed";
  if (hasOwe && !hasOwed) tone = "debt";
  else if (hasOwed && !hasOwe) tone = "credit";

  return { text: segments.join("; "), tone };
}
