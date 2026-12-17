"use client";

import { useEffect, useState } from "react";
import { History, X, Clock, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/formatDateTime";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  expenseId: string;
  expenseDescription: string;
}

export function ExpenseAuditModal({
  isOpen,
  onClose,
  expenseId,
  expenseDescription,
}: Props) {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    api
      .getExpenseHistory(expenseId)
      .then((data) => setHistory(data))
      .catch((err) => console.warn("Failed to load history:", err))
      .finally(() => setLoading(false));
  }, [isOpen, expenseId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="md-card-raised p-6 max-w-md w-full relative max-h-[85vh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-[var(--md-muted)] hover:text-slate-800 dark:hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-4">
          <History className="w-5 h-5 text-[var(--md-primary)]" />
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Edit History
            </h3>
            <p className="text-xs text-[var(--md-muted)] truncate max-w-xs">
              {expenseDescription}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {loading ? (
            <p className="text-xs text-[var(--md-muted)] text-center py-6">
              Loading history...
            </p>
          ) : history.length === 0 ? (
            <p className="text-xs text-[var(--md-muted)] text-center py-6">
              No previous edits recorded for this expense.
            </p>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl border border-[var(--md-border)] bg-[var(--md-surface)] space-y-2"
              >
                <div className="flex items-center justify-between text-[11px] text-[var(--md-muted)]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {item.actor_name}
                  </span>
                  <div className="flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    <span>{formatDateTime(item.created_at)}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {item.summary}
                </p>

                {item.diff && Object.keys(item.diff).length > 0 && (
                  <div className="pt-2 border-t border-[var(--md-border)] space-y-1">
                    {Object.entries(item.diff).map(([key, change]: [string, any]) => (
                      <div
                        key={key}
                        className="text-[11px] flex items-center gap-2 font-mono"
                      >
                        <span className="text-[var(--md-muted)] uppercase text-[9px] font-bold">
                          {key}:
                        </span>
                        <span className="line-through text-rose-500 truncate max-w-[100px]">
                          {String(change.old ?? "")}
                        </span>
                        <ArrowRight className="w-3 h-3 text-[var(--md-muted)] shrink-0" />
                        <span className="text-emerald-500 font-bold truncate max-w-[100px]">
                          {String(change.new ?? "")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
