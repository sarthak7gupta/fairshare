"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { generateUpiLink, sanitizeUpiAmount } from "@/lib/upi";
import { formatMoney } from "@/lib/currency";

type Props = {
  upiId: string;
  payeeName: string;
  amount: number;
  currency: string;
  note: string;
  payerLabel?: string;
  onRecordSettlement?: () => void;
};

export function UpiSettlePanel({
  upiId,
  payeeName,
  amount,
  currency,
  note,
  payerLabel,
  onRecordSettlement,
}: Props) {
  const [upiStarted, setUpiStarted] = useState(false);

  if (currency !== "INR" || amount <= 0 || !upiId) return null;

  const safeAmount = sanitizeUpiAmount(amount);
  let link: string;
  try {
    link = generateUpiLink(upiId, payeeName, safeAmount, note || "Fairshare settlement");
  } catch {
    return null;
  }

  return (
    <div className="rounded-xl border border-[var(--md-border)] bg-[var(--md-surface)] p-4 space-y-3">
      <p className="text-xs font-black uppercase tracking-wider text-[var(--md-muted)]">Pay via UPI</p>
      <p className="text-sm font-semibold">
        {payerLabel ?? `You pay ${payeeName}`}{" "}
        <span className="font-mono text-[var(--md-green)]">{formatMoney(safeAmount, "INR")}</span>
      </p>
      <p className="text-[11px] text-[var(--md-muted)]">
        Works with GPay, PhonePe, Paytm, BHIM, and other UPI apps. On desktop, scan the QR; on phone, tap
        Open UPI app.
      </p>
      <div className="flex justify-center py-2 bg-white rounded-lg">
        <QRCodeSVG value={link} size={160} />
      </div>
      <a
        href={link}
        onClick={() => setUpiStarted(true)}
        className="md-btn-green w-full text-center text-sm py-2.5"
      >
        Open UPI app
      </a>
      {onRecordSettlement && !upiStarted ? (
        <button
          type="button"
          onClick={() => setUpiStarted(true)}
          className="text-[11px] font-semibold text-[var(--md-green)] hover:underline w-full text-center"
        >
          Scanned the QR or paid already?
        </button>
      ) : null}
      {onRecordSettlement && upiStarted ? (
        <button
          type="button"
          onClick={onRecordSettlement}
          className="md-btn-secondary w-full text-sm py-2.5 font-semibold border-[var(--md-green)] text-[var(--md-green)]"
        >
          Paid? Record settlement
        </button>
      ) : onRecordSettlement ? (
        <p className="text-[10px] text-center text-[var(--md-muted)]">
          After you pay in your UPI app, record it here so balances stay in sync.
        </p>
      ) : null}
      <p className="text-[10px] text-[var(--md-muted)] font-mono break-all">{upiId}</p>
    </div>
  );
}
