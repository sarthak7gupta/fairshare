"use client";

import React from "react";
import { X } from "lucide-react";
import { UpiSettlePanel } from "@/components/UpiSettlePanel";
import { formatMoney } from "@/lib/currency";
import { generateUpiLink, sanitizeUpiAmount } from "@/lib/upi";
import { getSavedLanguage } from "@/lib/i18n";
import { youPayPhrase } from "@/lib/moneyPhrase";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  receiverName: string;
  upiId?: string;
  amount: number;
  currency?: string;
  upiLink?: string;
  paymentNote?: string;
  payerLabel?: string;
  onRecordSettlement?: () => void;
}

export const UpiQrDialog: React.FC<Props> = ({
  isOpen,
  onClose,
  receiverName,
  upiId,
  amount,
  currency = "INR",
  upiLink,
  paymentNote,
  payerLabel,
  onRecordSettlement,
}) => {
  if (!isOpen) return null;

  const lang = getSavedLanguage();
  const note = paymentNote || "Fairshare settlement";

  if (currency !== "INR") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="md-card-raised p-6 max-w-sm w-full relative">
          <button type="button" onClick={onClose} className="absolute top-4 right-4">
            <X className="w-5 h-5" />
          </button>
          <p className="text-sm font-semibold">UPI works for INR only</p>
          <p className="text-xs text-[var(--md-muted)] mt-2">
            This payment is in {currency}. Record it manually or settle in INR separately.
          </p>
        </div>
      </div>
    );
  }

  const safe = sanitizeUpiAmount(amount);
  const link = upiLink || (upiId ? generateUpiLink(upiId, receiverName, safe, note) : "");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="md-card-raised p-6 max-w-sm w-full relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          <X className="w-5 h-5" />
        </button>
        <h3 className="text-lg font-bold mb-1">Settle with {receiverName}</h3>
        <p className="text-sm font-semibold text-[var(--md-green)] mb-4">
          {payerLabel ?? youPayPhrase(receiverName, safe, lang)}
        </p>
        {upiId ? (
          <UpiSettlePanel
            upiId={upiId}
            payeeName={receiverName}
            amount={safe}
            currency="INR"
            note={note}
            payerLabel={payerLabel ?? youPayPhrase(receiverName, safe, lang)}
            onRecordSettlement={
              onRecordSettlement
                ? () => {
                    onClose();
                    onRecordSettlement();
                  }
                : undefined
            }
          />
        ) : (
          <p className="text-xs text-amber-600">No UPI ID on file for {receiverName}.</p>
        )}
        {link && !upiId && (
          <p className="text-xs font-mono break-all mt-2">{formatMoney(safe, "INR")}</p>
        )}
      </div>
    </div>
  );
};
