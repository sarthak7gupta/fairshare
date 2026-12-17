import { DEFAULT_CURRENCY, formatMoney } from "./currency";

export type NetBalanceTone = "settled" | "owe" | "owed" | "mixed";

export function formatNetBalanceLabel(
  byCurrency: Record<string, number>,
  defaultCurrency = DEFAULT_CURRENCY,
): { text: string; tone: NetBalanceTone } {
  const entries = Object.entries(byCurrency).filter(([, n]) => Math.abs(n) >= 0.005);
  if (entries.length === 0) {
    return { text: "settled up", tone: "settled" };
  }
  if (entries.length === 1) {
    const [cur, balance] = entries[0];
    const money = formatMoney(Math.abs(balance), cur || defaultCurrency);
    if (balance > 0.005) {
      return { text: `you are owed ${money}`, tone: "owed" };
    }
    return { text: `you owe ${money}`, tone: "owe" };
  }
  const owe: string[] = [];
  const owed: string[] = [];
  for (const [cur, net] of entries) {
    const chunk = `${cur} ${Math.abs(net).toFixed(2)}`;
    if (net < 0) owe.push(chunk);
    else owed.push(chunk);
  }
  const parts: string[] = [];
  if (owe.length) parts.push(`you owe ${owe.join(", ")}`);
  if (owed.length) parts.push(`you are owed ${owed.join(", ")}`);
  let tone: NetBalanceTone = "mixed";
  if (owe.length && !owed.length) tone = "owe";
  else if (owed.length && !owe.length) tone = "owed";
  return { text: parts.join(" · "), tone };
}
