"use client";

import React, { useState } from "react";
import { ArrowRight, QrCode, CheckCircle2, Sparkles } from "lucide-react";
import { UpiQrDialog } from "./UpiQrDialog";
import { ShareTextButton } from "./ShareTextButton";
import { formatMoney } from "@/lib/currency";
import { buildGroupDebtSummary } from "@/lib/whatsapp";
import { getSavedLanguage } from "@/lib/i18n";
import { youPayPhrase } from "@/lib/moneyPhrase";

interface Transfer {
  from_user: { id: string; name: string; upi_id?: string };
  to_user: { id: string; name: string; upi_id?: string };
  amount: number;
  currency: string;
  upi_link?: string;
}

interface Props {
  transfers: Transfer[];
  currentUserId?: string;
  groupName?: string;
  onSettleClick?: (transfer: Transfer) => void;
}

export const DebtSimplificationVisualizer: React.FC<Props> = ({
  transfers,
  currentUserId,
  groupName,
  onSettleClick,
}) => {
  const [selectedUpi, setSelectedUpi] = useState<Transfer | null>(null);
  const lang = getSavedLanguage();

  if (transfers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-center">
        <CheckCircle2 className="w-10 h-10 text-emerald-500 mb-2" />
        <h4 className="font-semibold text-slate-800 dark:text-slate-200">
          All Settled Up!
        </h4>
        <p className="text-xs text-slate-500 mt-1">
          No pending debts in this group. Everyone is even.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1 flex-wrap gap-2">
        <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
          <Sparkles className="w-3.5 h-3.5" />
          Simplified to {transfers.length} {transfers.length === 1 ? "payment" : "payments"}
        </span>
        {groupName && (
          <ShareTextButton
            label="Share debts"
            className="md-btn-secondary text-[10px] py-1 px-2"
            message={buildGroupDebtSummary(
              groupName,
              transfers.map((t) => ({
                from: t.from_user.id === currentUserId ? "You" : t.from_user.name,
                to: t.to_user.id === currentUserId ? "You" : t.to_user.name,
                amount: t.amount,
                currency: t.currency,
              })),
            )}
          />
        )}
      </div>

      <div className="space-y-2">
        {transfers.map((t, idx) => {
          const isDebtor = currentUserId === t.from_user.id;
          const isCreditor = currentUserId === t.to_user.id;

          return (
            <div
              key={idx}
              className={`p-3.5 rounded-xl border flex items-center justify-between transition-all ${
                isDebtor
                  ? "bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50"
                  : isCreditor
                  ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="font-medium text-sm text-slate-900 dark:text-slate-100">
                  {isDebtor ? "You" : t.from_user.name}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
                <span className="font-medium text-sm text-slate-900 dark:text-slate-100">
                  {isCreditor ? "You" : t.to_user.name}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums font-bold text-sm text-slate-900 dark:text-slate-100">
                  {t.currency === "INR"
                    ? formatMoney(t.amount, "INR")
                    : `${t.currency} ${t.amount.toFixed(2)}`}
                </span>

                {t.to_user.upi_id && t.currency === "INR" && isDebtor && (
                  <button
                    onClick={() => setSelectedUpi(t)}
                    className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors"
                    title="Pay with UPI"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                )}

                {onSettleClick && (
                  <button
                    onClick={() => onSettleClick(t)}
                    className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors"
                  >
                    Settle
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {selectedUpi && (
        <UpiQrDialog
          isOpen={true}
          onClose={() => setSelectedUpi(null)}
          receiverName={selectedUpi.to_user.name}
          upiId={selectedUpi.to_user.upi_id}
          amount={selectedUpi.amount}
          currency={selectedUpi.currency}
          upiLink={selectedUpi.upi_link}
          paymentNote={groupName ? `Fairshare ${groupName}` : "Fairshare settlement"}
          payerLabel={youPayPhrase(selectedUpi.to_user.name, selectedUpi.amount, lang)}
          onRecordSettlement={() => {
            const t = selectedUpi;
            setSelectedUpi(null);
            onSettleClick?.(t);
          }}
        />
      )}
    </div>
  );
};
