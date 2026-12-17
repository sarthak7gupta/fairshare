import { formatMoney } from "./currency";

export function buildSettleReminderMessage(opts: {
  debtorName: string;
  creditorName: string;
  amountInr: number;
  upiId?: string;
  groupName?: string;
}): string {
  const money = formatMoney(Math.round(opts.amountInr * 100) / 100, "INR");
  const ref = opts.groupName ? ` (${opts.groupName})` : "";
  const upi = opts.upiId ? ` UPI: ${opts.upiId}` : "";
  return `Fairshare${ref}: ${opts.debtorName} owes ${opts.creditorName} ${money}.${upi} Please settle up 🙏`;
}

export function buildGroupDebtSummary(
  groupName: string,
  transfers: Array<{
    from: string;
    to: string;
    amount: number;
    currency: string;
  }>,
): string {
  const lines = transfers.map((t) => {
    const money =
      t.currency === "INR" ? formatMoney(t.amount, "INR") : `${t.currency} ${t.amount.toFixed(2)}`;
    return `• ${t.from} → ${t.to}: ${money}`;
  });
  return [`Fairshare — ${groupName}`, "Simplified debts:", ...lines, "", "Sent from Fairshare"].join("\n");
}

export async function copyToClipboard(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}

export function whatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
