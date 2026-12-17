"use client";

import React, { useState } from "react";
import { X, Calendar, DollarSign, AlertCircle } from "lucide-react";
import { InLineCalculatorInput } from "./InLineCalculatorInput";
import { DEFAULT_CURRENCY, currencySymbol, formatMoney, roundMoney } from "@/lib/currency";
import { UpiSettlePanel } from "@/components/UpiSettlePanel";
import { P2PSettlePanel } from "@/components/P2PSettlePanel";
import { getSavedLanguage } from "@/lib/i18n";
import { youPayPhrase } from "@/lib/moneyPhrase";
import { sanitizeUpiAmount } from "@/lib/upi";
import { ShareTextButton } from "@/components/ShareTextButton";
import { buildSettleReminderMessage } from "@/lib/whatsapp";

interface Member {
  id: string;
  name: string;
  upi_id?: string;
  venmo_handle?: string;
  cashapp_tag?: string;
  paypal_me?: string;
  revolut_tag?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
  members: Member[];
  currentUserId: string;
  preselectedReceiverId?: string;
  prefilledAmount?: number;
  currency?: string;
  groupName?: string;
}

export const SettleUpModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSubmit,
  members,
  currentUserId,
  preselectedReceiverId,
  prefilledAmount,
  currency = DEFAULT_CURRENCY,
  groupName,
}) => {
  const eligibleReceivers = members.filter((m) => m.id !== currentUserId);
  const [receiverId, setReceiverId] = useState(
    preselectedReceiverId || (eligibleReceivers[0]?.id ?? "")
  );
  const [amount, setAmount] = useState<number>(prefilledAmount || 0);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<"confirmed" | "pending">("confirmed");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const receiver = members.find((m) => m.id === receiverId);
  const lang = getSavedLanguage();
  const upiNote = notes || (groupName ? `Fairshare ${groupName}` : "Fairshare settlement");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiverId) {
      setError("Please select who you are paying");
      return;
    }
    if (amount <= 0) {
      setError("Please enter an amount greater than 0");
      return;
    }
    if (currency === "INR" && amount < 1) {
      setError("UPI minimum amount is ₹1");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await onSubmit({
        receiver_id: receiverId,
        amount: roundMoney(amount),
        currency,
        date: new Date(date).toISOString(),
        notes,
        status,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to record settlement");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="md-card-raised p-6 max-w-md w-full relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">
          Record a Payment
        </h3>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex items-center gap-2 text-rose-600 dark:text-rose-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Recipient (Paying to)
            </label>
            <select
              value={receiverId}
              onChange={(e) => setReceiverId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {eligibleReceivers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.upi_id ? `(${m.upi_id})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Amount
            </label>
            <InLineCalculatorInput
              value={amount}
              onChange={setAmount}
              currency={currencySymbol(currency)}
            />
            {prefilledAmount != null && amount > prefilledAmount + 0.005 && (
              <p className="mt-2 text-[11px] font-medium text-[var(--md-muted)]">
                Amount exceeds simplified debt ({formatMoney(prefilledAmount, currency)}). Over-payment is allowed if
                intentional.
              </p>
            )}
            {currency === "INR" && (
              <button
                type="button"
                className="mt-2 text-[11px] font-semibold text-[var(--md-green)] hover:underline"
                onClick={() => setAmount(Math.round(amount / 10) * 10 || 10)}
              >
                Round to nearest ₹10 (cash)
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Settlement Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Notes (e.g. UPI Ref / Cash / Bank Transfer)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Paid via Google Pay"
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {["UPI", "Cash", "UPI + cash", "GPay ref"].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="text-[10px] px-2 py-0.5 rounded-md border border-[var(--md-border)] font-semibold"
                  onClick={() =>
                    setNotes(
                      chip === "UPI + cash"
                        ? "UPI ₹___ + cash ₹___"
                        : chip === "GPay ref"
                          ? "GPay ref: "
                          : chip,
                    )
                  }
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {receiver && amount > 0 && (
            <P2PSettlePanel
              key={`${receiverId}-${amount}`}
              recipient={receiver}
              amount={roundMoney(amount)}
              currency={currency}
              groupName={groupName}
              onRecordSettlement={() => {
                document.getElementById("settle-record-submit")?.scrollIntoView({
                  behavior: "smooth",
                });
              }}
            />
          )}

          {receiver?.upi_id && currency === "INR" && amount >= 1 && (
            <ShareTextButton
              label="WhatsApp reminder"
              message={buildSettleReminderMessage({
                debtorName: "You",
                creditorName: receiver.name,
                amountInr: sanitizeUpiAmount(amount),
                upiId: receiver.upi_id,
                groupName,
              })}
              className="md-btn-secondary text-xs py-1.5"
            />
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Payment status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "confirmed" | "pending")}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm"
            >
              <option value="confirmed">Confirmed (paid)</option>
              <option value="pending">Pending (honor system)</option>
            </select>
          </div>

          <div className="flex gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="settle-record-submit"
              disabled={loading}
              className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {loading ? "Recording..." : "Record Payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
