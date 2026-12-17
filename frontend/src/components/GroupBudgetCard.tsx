"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Calendar, CheckCircle2, ChevronRight, DollarSign, TrendingUp } from "lucide-react";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/currency";

interface Props {
  groupId: string;
  groupCurrency?: string;
}

export function GroupBudgetCard({ groupId, groupCurrency = "INR" }: Props) {
  const [budgetData, setBudgetData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [budgetAmount, setBudgetAmount] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchBudget = async () => {
    try {
      const data = await api.getGroupBudget(groupId);
      setBudgetData(data);
      if (data.budget_amount) setBudgetAmount(String(data.budget_amount));
      if (data.trip_start_date) setStartDate(data.trip_start_date.split("T")[0]);
      if (data.trip_end_date) setEndDate(data.trip_end_date.split("T")[0]);
    } catch (err) {
      console.warn("Failed to load budget:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBudget();
  }, [groupId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateGroupBudget(groupId, {
        budget_amount: budgetAmount ? parseFloat(budgetAmount) : null,
        trip_start_date: startDate ? new Date(startDate).toISOString() : null,
        trip_end_date: endDate ? new Date(endDate).toISOString() : null,
      });
      setBudgetData(updated);
      setEditing(false);
    } catch (err) {
      console.error("Save budget error:", err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  const hasBudget = budgetData && budgetData.budget_amount !== null && budgetData.budget_amount > 0;

  if (!hasBudget && !editing) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--md-border)] p-4 flex items-center justify-between bg-[var(--md-surface)]/50">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[var(--md-primary)]/10 text-[var(--md-primary)]">
            <DollarSign className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold">Track Trip / Group Budget</p>
            <p className="text-[11px] text-[var(--md-muted)]">Set a spending target and get pacing alerts</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--md-surface-subtle)] hover:bg-[var(--md-border)] transition-colors"
        >
          Set Budget
        </button>
      </div>
    );
  }

  if (editing) {
    return (
      <form onSubmit={handleSave} className="rounded-xl border border-[var(--md-border)] p-4 bg-[var(--md-surface)] space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-muted)]">Group Budget Settings</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-semibold text-[var(--md-muted)] block mb-1">Target Budget ({groupCurrency})</label>
            <input
              type="number"
              step="any"
              placeholder="e.g. 50000"
              value={budgetAmount}
              onChange={(e) => setBudgetAmount(e.target.value)}
              className="w-full text-xs p-2 rounded-lg border border-[var(--md-border)] bg-[var(--md-bg)]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[var(--md-muted)] block mb-1">Trip Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full text-xs p-2 rounded-lg border border-[var(--md-border)] bg-[var(--md-bg)]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[var(--md-muted)] block mb-1">Trip End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full text-xs p-2 rounded-lg border border-[var(--md-border)] bg-[var(--md-bg)]"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="px-3 py-1.5 text-xs rounded-lg border border-[var(--md-border)] hover:bg-[var(--md-surface-subtle)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-3 py-1.5 text-xs font-bold rounded-lg bg-[var(--md-primary)] text-white hover:opacity-90"
          >
            {saving ? "Saving..." : "Save Budget"}
          </button>
        </div>
      </form>
    );
  }

  const {
    total_spent,
    budget_amount,
    percentage_used,
    remaining_budget,
    status,
    alert_message,
    total_days,
    days_elapsed,
    days_remaining,
    expected_daily_budget,
    actual_daily_spend,
  } = budgetData;

  const pctClamped = Math.min(100, percentage_used || 0);

  const statusColor =
    status === "OVER_BUDGET" || status === "CRITICAL"
      ? "text-rose-600 bg-rose-50 dark:bg-rose-950/40 border-rose-200"
      : status === "PACING_FAST"
      ? "text-amber-600 bg-amber-50 dark:bg-amber-950/40 border-amber-200"
      : "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200";

  return (
    <div className="rounded-xl border border-[var(--md-border)] p-4 bg-[var(--md-surface)] space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[var(--md-primary)]" />
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--md-muted)]">Budget & Pacing</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${statusColor}`}>
            {status === "OVER_BUDGET"
              ? "Over Budget"
              : status === "CRITICAL"
              ? "Critical Pace"
              : status === "PACING_FAST"
              ? "Fast Pacing"
              : "On Track"}
          </span>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-[11px] text-[var(--md-muted)] hover:underline"
          >
            Edit
          </button>
        </div>
      </div>

      <div className="flex items-baseline justify-between">
        <div>
          <span className="text-lg font-extrabold font-mono text-slate-900 dark:text-white">
            {formatMoney(total_spent, groupCurrency)}
          </span>
          <span className="text-xs text-[var(--md-muted)] ml-1">
            of {formatMoney(budget_amount, groupCurrency)} ({percentage_used}%)
          </span>
        </div>
        <span className="text-xs font-semibold text-[var(--md-muted)]">
          {remaining_budget >= 0
            ? `${formatMoney(remaining_budget, groupCurrency)} left`
            : `${formatMoney(Math.abs(remaining_budget), groupCurrency)} over`}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-[var(--md-border)] h-2 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            percentage_used > 100
              ? "bg-rose-500"
              : percentage_used > 80
              ? "bg-amber-500"
              : "bg-emerald-500"
          }`}
          style={{ width: `${pctClamped}%` }}
        />
      </div>

      {/* Alert Banner */}
      {alert_message && (
        <div
          className={`flex items-start gap-2 p-2 rounded-lg text-xs font-medium border ${statusColor}`}
        >
          {status === "OVER_BUDGET" || status === "CRITICAL" ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{alert_message}</span>
        </div>
      )}

      {/* Trip Length Details */}
      {total_days && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-[var(--md-muted)] border-t border-[var(--md-border)]">
          <div>
            <span>Day: </span>
            <strong className="text-slate-800 dark:text-slate-200">
              {days_elapsed} of {total_days}
            </strong>
          </div>
          <div>
            <span>Daily target: </span>
            <strong className="text-slate-800 dark:text-slate-200 font-mono">
              {formatMoney(expected_daily_budget, groupCurrency)}
            </strong>
          </div>
          <div>
            <span>Daily spent: </span>
            <strong className="text-slate-800 dark:text-slate-200 font-mono">
              {formatMoney(actual_daily_spend, groupCurrency)}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
}
