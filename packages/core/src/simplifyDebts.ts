import type { LocalExpense, LocalSettlement } from "./guestLocal";
import { expensePaidMap } from "./expensePayers";

export type SimplifiedTransfer = {
  from_user: { id: string; name: string };
  to_user: { id: string; name: string };
  amount: number;
  currency: string;
};

/** Min-cash-flow debt simplifier for guest mode (cents internally). */
export function simplifyLocalDebts(
  expenses: LocalExpense[],
  settlements: LocalSettlement[],
  groupCurrency: string,
): SimplifiedTransfer[] {
  const balances: Record<string, number> = {};

  for (const exp of expenses) {
    if (exp.is_deleted) continue;
    const paid = expensePaidMap(exp);
    for (const [uid, amt] of Object.entries(paid)) {
      balances[uid] = (balances[uid] || 0) + Math.round(amt * 100);
    }
    for (const sp of exp.splits) {
      balances[sp.user_id] = (balances[sp.user_id] || 0) - Math.round(sp.amount * 100);
    }
  }

  for (const st of settlements) {
    if ((st.status ?? "confirmed") === "pending") continue;
    const cents = Math.round(st.amount * 100);
    if (st.record_type === "received") {
      balances[st.payer_id] = (balances[st.payer_id] || 0) - cents;
      balances[st.receiver_id] = (balances[st.receiver_id] || 0) + cents;
    } else {
      balances[st.payer_id] = (balances[st.payer_id] || 0) + cents;
      balances[st.receiver_id] = (balances[st.receiver_id] || 0) - cents;
    }
  }

  const debtors: Array<[string, number]> = [];
  const creditors: Array<[string, number]> = [];

  for (const [uid, b] of Object.entries(balances)) {
    if (b < 0) debtors.push([uid, -b]);
    else if (b > 0) creditors.push([uid, b]);
  }

  const transfers: SimplifiedTransfer[] = [];
  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort((a, b) => b[1] - a[1]);
    creditors.sort((a, b) => b[1] - a[1]);

    const d = debtors[0];
    const c = creditors[0];
    const settle = Math.min(d[1], c[1]);

    if (settle > 0) {
      transfers.push({
        from_user: { id: d[0], name: d[0] === "guest-user" ? "You" : d[0] },
        to_user: { id: c[0], name: c[0] === "guest-user" ? "You" : c[0] },
        amount: settle / 100,
        currency: groupCurrency,
      });
    }

    d[1] -= settle;
    c[1] -= settle;
    if (d[1] === 0) debtors.shift();
    if (c[1] === 0) creditors.shift();
  }

  return transfers;
}
