"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { GUEST_STORAGE_LIMITS } from "@/lib/guestLimits";

type Props = {
  groupCount: number;
  transactionCount: number;
  /** e.g. "this group" or omitted on dashboard when same as peak */
  transactionHint?: string;
  className?: string;
};

export function GuestUsageBanner({
  groupCount,
  transactionCount,
  transactionHint,
  className = "",
}: Props) {
  const groupLimit = GUEST_STORAGE_LIMITS.maxGroups;
  const txLimit = GUEST_STORAGE_LIMITS.maxTransactionsPerGroup;
  const groupPct = groupCount / groupLimit;
  const txPct = transactionCount / txLimit;
  const hot = groupPct >= 0.8 || txPct >= 0.8;

  return (
    <div
      className={`md-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm ${className}`}
      style={{ background: hot ? "var(--md-amber-soft)" : "var(--md-surface)" }}
    >
      <div className="flex items-start gap-2 min-w-0">
        <ShieldAlert
          className={`h-5 w-5 shrink-0 ${hot ? "text-[var(--md-amber)]" : "text-[var(--md-muted)]"}`}
        />
        <div className="min-w-0">
          <span className="font-black uppercase text-xs tracking-wide text-[var(--md-amber)]">
            Guest mode
          </span>
          <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[var(--md-ink)]">
            {groupCount}/{groupLimit} groups · {transactionCount}/{txLimit} transactions
            {transactionHint ? (
              <span className="font-sans font-normal text-[var(--md-muted)] text-xs ml-1">
                ({transactionHint})
              </span>
            ) : null}
          </p>
          <p className="text-xs text-[var(--md-muted)] mt-1">
            Expenses and settlements count toward the per-group cap. Debt simplification runs on your device.
          </p>
        </div>
      </div>
      <Link href="/" className="md-btn-secondary shrink-0 text-xs">
        Create account
      </Link>
    </div>
  );
}
