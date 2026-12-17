"use client";

import { useEffect, useState } from "react";
import { Check, CheckCircle2, ChevronRight, Layers, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/currency";
import { P2PSettlePanel } from "./P2PSettlePanel";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSettled?: () => void;
  currentUserId: string;
}

export function BatchSettleUpModal({
  isOpen,
  onClose,
  onSettled,
  currentUserId,
}: Props) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successCount, setSuccessCount] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setSuccessCount(null);
    api.getOptimizedDebtsGraph()
      .then((res) => setData(res))
      .catch((err) => console.warn("Failed to load optimized debts:", err))
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const transfers = data?.transfers || [];
  const debtsToPay = transfers.filter((t: any) => t.from_user.id === currentUserId);
  const debtsToReceive = transfers.filter((t: any) => t.to_user.id === currentUserId);

  const handleSettleAll = async () => {
    if (debtsToPay.length === 0) return;
    setSubmitting(true);
    try {
      const payload = debtsToPay.map((t: any) => ({
        receiver_id: t.to_user.id,
        amount: t.amount,
        currency: t.currency,
        notes: "Batch cross-group settlement",
      }));
      const res = await api.createBatchSettlement(payload);
      setSuccessCount(res.created_count);
      if (onSettled) onSettled();
    } catch (err) {
      console.error("Batch settle error:", err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="md-card-raised p-6 max-w-lg w-full relative max-h-[90vh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-[var(--md-muted)] hover:text-slate-800 dark:hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-2">
          <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Cross-Group Batch Settle</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 font-extrabold flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Graph Optimized
              </span>
            </h3>
            <p className="text-xs text-[var(--md-muted)]">
              Collapses circular debts across all your groups into minimal payments
            </p>
          </div>
        </div>

        {data && (
          <div className="grid grid-cols-3 gap-2 my-3 p-3 rounded-xl bg-[var(--md-surface-subtle)] text-center text-xs">
            <div>
              <span className="text-[10px] text-[var(--md-muted)] block">Before</span>
              <strong className="text-slate-800 dark:text-slate-200">{data.baseline_transfer_count} payments</strong>
            </div>
            <div>
              <span className="text-[10px] text-[var(--md-muted)] block">Optimized</span>
              <strong className="text-emerald-600">{data.optimized_transfer_count} payments</strong>
            </div>
            <div>
              <span className="text-[10px] text-[var(--md-muted)] block">Saved</span>
              <strong className="text-purple-600">⚡ {data.transfers_saved} eliminated</strong>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {loading ? (
            <p className="text-xs text-[var(--md-muted)] text-center py-8">
              Calculating minimal transfer graph...
            </p>
          ) : successCount !== null ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Successfully recorded {successCount} settlement{successCount !== 1 ? "s" : ""}!
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold rounded-lg bg-[var(--md-primary)] text-white"
              >
                Done
              </button>
            </div>
          ) : debtsToPay.length === 0 ? (
            <div className="py-8 text-center space-y-1">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                You have no outstanding debts to pay!
              </p>
              <p className="text-xs text-[var(--md-muted)]">
                All your balances are settled or you are only owed money.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-muted)]">
                Payments You Need to Make ({debtsToPay.length})
              </p>
              {debtsToPay.map((t: any, idx: number) => (
                <div key={idx} className="p-3 rounded-xl border border-[var(--md-border)] bg-[var(--md-surface)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      Pay <strong className="text-slate-900 dark:text-white">{t.to_user.name}</strong>
                    </span>
                    <span className="text-sm font-mono font-bold text-[var(--md-green)]">
                      {formatMoney(t.amount, t.currency)}
                    </span>
                  </div>

                  <P2PSettlePanel
                    recipient={t.to_user}
                    amount={t.amount}
                    currency={t.currency}
                    groupName="Cross-Group Optimization"
                  />
                </div>
              ))}
            </div>
          )}

          {debtsToReceive.length > 0 && successCount === null && (
            <div className="space-y-2 pt-2 border-t border-[var(--md-border)]">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-muted)]">
                You Are Owed ({debtsToReceive.length})
              </p>
              {debtsToReceive.map((t: any, idx: number) => (
                <div key={idx} className="p-2.5 rounded-lg border border-[var(--md-border)] flex items-center justify-between text-xs">
                  <span>{t.from_user.name} owes you</span>
                  <strong className="text-emerald-600 font-mono">{formatMoney(t.amount, t.currency)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        {debtsToPay.length > 0 && successCount === null && (
          <div className="pt-4 border-t border-[var(--md-border)] flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 text-xs font-semibold rounded-lg border border-[var(--md-border)] hover:bg-[var(--md-surface-subtle)]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSettleAll}
              className="flex-1 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors"
            >
              {submitting ? "Recording..." : `Mark All ${debtsToPay.length} as Settled`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
