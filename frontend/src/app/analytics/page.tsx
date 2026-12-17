"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Coins, FileDown } from "lucide-react";
import { api, getToken, isGuestMode } from "@/lib/api";
import { downloadAnalyticsPdf, printAnalyticsSummary } from "@/lib/analyticsExport";
import { formatMoney, getSavedCurrency } from "@/lib/currency";

type Analytics = {
  category_breakdown: { category: string; label: string; amount: number }[];
  monthly_spend: { month: string; your_share: number }[];
  your_share_total: number;
  expense_count: number;
  settlements_paid_inr: number;
  settlements_received_inr: number;
};

export default function AnalyticsPage() {
  const router = useRouter();
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportError, setExportError] = useState<string | null>(null);
  const currency = getSavedCurrency();

  useEffect(() => {
    if (!getToken()) {
      router.replace("/");
      return;
    }
    if (isGuestMode()) {
      router.replace("/dashboard");
      return;
    }
    void (async () => {
      try {
        setData(await api.getMyAnalytics(6));
      } catch {
        setData(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  const maxCat = useMemo(
    () => Math.max(...(data?.category_breakdown.map((c) => c.amount) ?? [1]), 1),
    [data]
  );

  if (loading) {
    return (
      <div className="py-20 flex justify-center text-[var(--md-muted)]">
        <Coins className="h-8 w-8 animate-pulse text-[var(--md-green)]" />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <div>
        <h1 className="text-3xl md-display flex items-center gap-2">
          <BarChart3 className="h-8 w-8 text-[var(--md-green)]" />
          Analytics
        </h1>
        <p className="text-sm text-[var(--md-muted)] mt-1">
          Your share of spending (last 6 months). Categories auto-tagged from descriptions — change per expense when adding.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <div className="md-card p-4">
          <p className="text-xs font-black uppercase text-[var(--md-muted)]">Your share</p>
          <p className="text-xl font-bold font-mono mt-1">{formatMoney(data.your_share_total, currency)}</p>
        </div>
        <div className="md-card p-4">
          <p className="text-xs font-black uppercase text-[var(--md-muted)]">Expenses</p>
          <p className="text-xl font-bold mt-1">{data.expense_count}</p>
        </div>
        <div className="md-card p-4">
          <p className="text-xs font-black uppercase text-[var(--md-muted)]">Settlements (INR)</p>
          <p className="text-xs mt-1 font-mono">
            Paid {formatMoney(data.settlements_paid_inr, "INR")} · Received{" "}
            {formatMoney(data.settlements_received_inr, "INR")}
          </p>
        </div>
      </div>

      <section className="md-card p-5 space-y-4">
        <h2 className="text-sm font-black uppercase tracking-wider text-[var(--md-muted)]">
          Spend by category
        </h2>
        {data.category_breakdown.length === 0 ? (
          <p className="text-sm text-[var(--md-muted)]">No categorized expenses yet.</p>
        ) : (
          <ul className="space-y-3">
            {data.category_breakdown.map((row) => (
              <li key={row.category}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-semibold">{row.label}</span>
                  <span className="font-mono">{formatMoney(row.amount, currency)}</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--md-border)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--md-green)] rounded-full"
                    style={{ width: `${Math.min(100, (row.amount / maxCat) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="md-card p-5 space-y-3">
        <h2 className="text-sm font-black uppercase tracking-wider text-[var(--md-muted)]">
          Monthly trend (your share)
        </h2>
        {data.monthly_spend.length === 0 ? (
          <p className="text-sm text-[var(--md-muted)]">No data in range.</p>
        ) : (
          <ul className="space-y-2 text-sm font-mono">
            {data.monthly_spend.map((m) => (
              <li key={m.month} className="flex justify-between border-b border-[var(--md-border)] pb-1">
                <span>{m.month}</span>
                <span>{formatMoney(m.your_share, currency)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="md-card p-5 space-y-2">
        <h2 className="text-sm font-black uppercase tracking-wider text-[var(--md-muted)]">
          Reimbursement / HRA
        </h2>
        <p className="text-sm text-[var(--md-muted)]">
          Export a printable summary for drafts and employer packets. Use group activity CSV for line-item proofs.
        </p>
        {exportError ? (
          <p className="text-sm font-medium text-[var(--md-danger)]">{exportError}</p>
        ) : null}
        <div className="flex flex-wrap gap-2 mt-2">
          <button
            type="button"
            className="md-btn-primary text-sm inline-flex"
            onClick={() => {
              setExportError(null);
              void downloadAnalyticsPdf(data, currency).catch((err) => {
                setExportError(err instanceof Error ? err.message : "Export failed");
              });
            }}
          >
            <FileDown className="h-4 w-4" />
            Download PDF file
          </button>
          <button
            type="button"
            className="md-btn-secondary text-sm inline-flex"
            onClick={() => {
              setExportError(null);
              try {
                printAnalyticsSummary(data, currency);
              } catch (err) {
                setExportError(err instanceof Error ? err.message : "Export failed");
              }
            }}
          >
            Print / Save via browser
          </button>
        </div>
        <p className="text-[11px] text-[var(--md-muted)]">
          PDF file uses jsPDF. Print button opens the browser print dialog.
        </p>
      </section>

      <Link href="/dashboard" className="md-btn-secondary text-sm inline-flex">
        Back to dashboard
      </Link>
    </div>
  );
}
