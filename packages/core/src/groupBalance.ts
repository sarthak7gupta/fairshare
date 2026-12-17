import { roundMoney } from "./currency";
import { expensePaidMap } from "./expensePayers";

export type ExpenseLike = {
  payer_id: string;
  amount: number;
  currency?: string;
  is_deleted?: boolean;
  splits: Array<{ user_id: string; amount: number }>;
  payers?: Array<{ user_id: string; amount: number }>;
};

export type SettlementLike = {
  payer_id: string;
  receiver_id: string;
  amount: number;
  currency?: string;
  status?: string;
  record_type?: "pay" | "received";
};

export function settlementAffectsBalance(st: SettlementLike): boolean {
  return (st.status ?? "confirmed") !== "pending";
}

function pruneNearZero(byCurrency: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [cur, net] of Object.entries(byCurrency)) {
    const n = roundMoney(net);
    if (Math.abs(n) >= 0.005) out[cur] = n;
  }
  return out;
}

/** Net balance in a group: positive = user is owed, negative = user owes. */
export function computeUserNetBalanceInGroup(
  userId: string,
  expenses: ExpenseLike[],
  settlements: SettlementLike[],
): number {
  const byCur = computeUserNetBalanceInGroupByCurrency(userId, expenses, settlements);
  const keys = Object.keys(byCur);
  if (keys.length === 0) return 0;
  if (keys.length === 1) return byCur[keys[0]];
  return 0;
}

export function computeUserNetBalanceInGroupByCurrency(
  userId: string,
  expenses: ExpenseLike[],
  settlements: SettlementLike[],
  defaultCurrency = "INR",
): Record<string, number> {
  const nets: Record<string, number> = {};

  const bump = (currency: string, delta: number) => {
    const cur = currency || defaultCurrency;
    nets[cur] = roundMoney((nets[cur] ?? 0) + delta);
  };

  for (const exp of expenses) {
    if (exp.is_deleted) continue;
    const cur = exp.currency || defaultCurrency;
    const paid = expensePaidMap(exp);
    if (userId in paid) bump(cur, paid[userId]);
    const split = exp.splits.find((s) => s.user_id === userId);
    if (split) bump(cur, -split.amount);
  }

  for (const st of settlements) {
    if (!settlementAffectsBalance(st)) continue;
    const cur = st.currency || defaultCurrency;
    if (st.record_type === "received") {
      if (st.payer_id === userId) bump(cur, -st.amount);
      if (st.receiver_id === userId) bump(cur, st.amount);
    } else {
      if (st.payer_id === userId) bump(cur, st.amount);
      if (st.receiver_id === userId) bump(cur, -st.amount);
    }
  }

  return pruneNearZero(nets);
}

/** Sum several per-currency maps (e.g. all groups in guest mode). */
export function mergeBalancesByCurrency(
  maps: Record<string, Record<string, number>> | Record<string, number>[],
): Record<string, number> {
  const out: Record<string, number> = {};
  const list = Array.isArray(maps) ? maps : Object.values(maps);
  for (const byCur of list) {
    for (const [cur, amt] of Object.entries(byCur)) {
      out[cur] = roundMoney((out[cur] ?? 0) + amt);
    }
  }
  return pruneNearZero(out);
}
