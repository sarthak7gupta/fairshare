import type { ExpenseLike } from "./groupBalance";

export type PayerContribution = { user_id: string; amount: number };

export function expensePaidMap(exp: ExpenseLike): Record<string, number> {
  if (exp.payers?.length) {
    const out: Record<string, number> = {};
    for (const p of exp.payers) {
      out[p.user_id] = (out[p.user_id] ?? 0) + p.amount;
    }
    return out;
  }
  return { [exp.payer_id]: exp.amount };
}

export function formatExpensePayersLabel(
  exp: {
    payer_id: string;
    amount: number;
    payer?: { name: string };
    payers?: Array<{ user_id: string; amount: number; user?: { name: string } }>;
  },
  nameOf: (userId: string, fallback?: string) => string,
): string {
  const paid = exp.payers?.length
    ? exp.payers
    : [{ user_id: exp.payer_id, amount: exp.amount, user: exp.payer }];
  if (paid.length <= 1) {
    const p = paid[0];
    return nameOf(p.user_id, p.user?.name ?? "Someone");
  }
  return paid
    .map((p) => `${nameOf(p.user_id, p.user?.name ?? "Someone")} (${p.amount.toFixed(2)})`)
    .join(", ");
}

/** Guest / client-side payer allocation (mirrors backend split_calculator payer modes). */
export function computePayerAmounts(
  totalAmount: number,
  payerIds: string[],
  payerType: string,
  payerData?: Record<string, unknown> | null,
): Record<string, number> {
  if (payerIds.length === 0) throw new Error("At least one payer is required");
  if (payerIds.length === 1) return { [payerIds[0]]: totalAmount };

  const totalCents = Math.round(totalAmount * 100);
  if (totalCents <= 0) throw new Error("Total amount must be greater than zero");

  if (payerType === "EXACT") {
    const exact = (payerData?.exact ?? {}) as Record<string, number>;
    const out: Record<string, number> = {};
    let sum = 0;
    for (const uid of payerIds) {
      const cents = Math.round(Number(exact[uid] ?? 0) * 100);
      out[uid] = cents / 100;
      sum += cents;
    }
    if (sum !== totalCents) throw new Error("Payer amounts must equal expense total");
    return out;
  }

  if (payerType === "SHARES") {
    const shares = (payerData?.shares ?? {}) as Record<string, number>;
    let totalShares = 0;
    for (const uid of payerIds) {
      const s = Number(shares[uid] ?? 1);
      if (!Number.isFinite(s) || s <= 0) throw new Error(`Share count for ${uid} must be positive`);
      totalShares += s;
    }
    const splitsCents: Record<string, number> = {};
    const remainders: Array<{ rem: number; uid: string }> = [];
    let allocated = 0;
    for (const uid of payerIds) {
      const s = Number(shares[uid] ?? 1);
      const raw = (totalCents * s) / totalShares;
      const base = Math.floor(raw);
      splitsCents[uid] = base;
      allocated += base;
      remainders.push({ rem: raw - base, uid });
    }
    let diff = totalCents - allocated;
    remainders.sort((a, b) => b.rem - a.rem);
    for (let i = 0; diff > 0 && i < remainders.length; i++) {
      splitsCents[remainders[i].uid] += 1;
      diff -= 1;
    }
    const out: Record<string, number> = {};
    for (const uid of payerIds) out[uid] = splitsCents[uid] / 100;
    return out;
  }

  if (payerType === "PERCENTAGE") {
    const percentages = (payerData?.percentages ?? {}) as Record<string, number>;
    let totalPct = 0;
    for (const uid of payerIds) totalPct += Number(percentages[uid] ?? 0);
    if (Math.abs(totalPct - 100) > 0.01) {
      throw new Error(`Percentages must sum to 100%, current sum: ${totalPct}%`);
    }
    const splitsCents: Record<string, number> = {};
    const remainders: Array<{ rem: number; uid: string }> = [];
    let allocated = 0;
    for (const uid of payerIds) {
      const pct = Number(percentages[uid] ?? 0);
      const raw = (totalCents * pct) / 100;
      const base = Math.floor(raw);
      splitsCents[uid] = base;
      allocated += base;
      remainders.push({ rem: raw - base, uid });
    }
    let diff = totalCents - allocated;
    remainders.sort((a, b) => b.rem - a.rem);
    for (let i = 0; diff > 0 && i < remainders.length; i++) {
      splitsCents[remainders[i].uid] += 1;
      diff -= 1;
    }
    const out: Record<string, number> = {};
    for (const uid of payerIds) out[uid] = splitsCents[uid] / 100;
    return out;
  }

  const n = payerIds.length;
  const base = Math.floor(totalCents / n);
  const rem = totalCents % n;
  const out: Record<string, number> = {};
  for (const uid of payerIds) out[uid] = base / 100;
  for (let i = 0; i < rem; i++) {
    const uid = payerIds[i];
    out[uid] = Math.round(out[uid] * 100 + 1) / 100;
  }
  return out;
}
