"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Coins, QrCode, ArrowRightLeft, History } from "lucide-react";
import { api, getCurrentUserStored } from "@/lib/api";
import { formatNetBalanceLabel } from "@/lib/groupBalance";
import { getSavedLanguage } from "@/lib/i18n";
import { sanitizeUpiAmount } from "@/lib/upi";
import { buildSettleReminderMessage } from "@/lib/whatsapp";
import { ActivityFeed } from "@/components/ActivityFeed";
import { UpiQrDialog } from "@/components/UpiQrDialog";
import { SettleUpModal } from "@/components/SettleUpModal";
import { ShareTextButton } from "@/components/ShareTextButton";

export default function FriendPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const friendId = resolvedParams.id;

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [balanceData, setBalanceData] = useState<any>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [isQrOpen, setIsQrOpen] = useState(false);
  const [isSettleOpen, setIsSettleOpen] = useState(false);

  useEffect(() => {
    setCurrentUser(getCurrentUserStored());
    loadData();
  }, [friendId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [bal, acts] = await Promise.all([
        api.getFriendBalance(friendId),
        api.getFriendActivities(friendId),
      ]);
      setBalanceData(bal);
      setActivities(acts);
    } catch (err) {
      console.error("Error loading friend data:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSettle = async (data: any) => {
    await api.createSettlement({ ...data, receiver_id: friendId });
    await loadData();
  };

  if (loading || !balanceData) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-slate-400">
        <Coins className="w-8 h-8 animate-spin text-emerald-600 mb-3" />
        <p className="text-sm">Calculating balance with friend...</p>
      </div>
    );
  }

  const { friend, balances_by_currency, breakdown, status, upi_link } = balanceData;
  const lang = getSavedLanguage();
  const balanceLabel = formatNetBalanceLabel(balances_by_currency ?? {}, "INR", lang);
  const breakdownRows: Array<{
    group_id: string | null;
    group_name: string;
    balances_by_currency: Record<string, number>;
  }> = breakdown ?? [];

  const activeCurrencies = Object.entries(balances_by_currency ?? {}).filter(
    ([, v]) => Math.abs(Number(v)) >= 0.005,
  );
  const inrOnlyYouOwe =
    status === "owes" &&
    activeCurrencies.length === 1 &&
    activeCurrencies[0][0] === "INR" &&
    Boolean(friend.upi_id);
  const inrOweAmount = inrOnlyYouOwe ? sanitizeUpiAmount(Math.abs(Number(activeCurrencies[0][1]))) : 0;
  const settleCurrency = activeCurrencies.length === 1 ? activeCurrencies[0][0] : "INR";

  return (
    <div className="space-y-6 max-w-3xl mx-auto animate-fade-in">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard"
          className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {friend.name}
          </h1>
          <p className="text-xs text-slate-500">
            {friend.email || "Non-registered member"} {friend.upi_id ? `• UPI: ${friend.upi_id}` : ""}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Overall balance (all groups + direct)
          </span>
          <div className="flex flex-col gap-1">
            <span
              className={`text-lg sm:text-xl font-bold font-mono tabular-nums leading-snug ${balanceLabel.className}`}
            >
              {balanceLabel.text}
            </span>
            {status === "mixed" && (
              <span className="text-xs text-slate-500">Balances differ by currency — settle each separately.</span>
            )}
            {status !== "mixed" && status !== "settled" && (
              <span className="text-sm font-medium text-slate-500">
                {status === "owed"
                  ? `${friend.name} owes you`
                  : `You owe ${friend.name}`}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {inrOnlyYouOwe && inrOweAmount >= 1 && (
            <>
              <button
                onClick={() => setIsQrOpen(true)}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-semibold transition-colors"
              >
                <QrCode className="w-4 h-4 text-emerald-600" />
                Pay with UPI
              </button>
              <ShareTextButton
                label="WhatsApp reminder"
                className="md-btn-secondary text-xs py-2.5"
                message={buildSettleReminderMessage({
                  debtorName: currentUser?.name ?? "You",
                  creditorName: friend.name,
                  amountInr: inrOweAmount,
                  upiId: friend.upi_id,
                })}
              />
            </>
          )}
          {friend.upi_id && status === "owes" && !inrOnlyYouOwe && (
            <p className="text-[10px] text-slate-500 max-w-[12rem] text-center sm:text-left">
              UPI QR only for single-currency INR balance.
            </p>
          )}

          <button
            onClick={() => setIsSettleOpen(true)}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            <ArrowRightLeft className="w-4 h-4" />
            Record Payment
          </button>
        </div>
      </div>

      {breakdownRows.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Where it comes from</h3>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {breakdownRows.map((row) => {
              const rowLabel = formatNetBalanceLabel(row.balances_by_currency ?? {}, "INR", lang);
              const inner = (
                <>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{row.group_name}</p>
                  <p className={`text-xs font-mono mt-0.5 ${rowLabel.className}`}>
                    {Object.keys(row.balances_by_currency ?? {}).length === 0
                      ? "settled up"
                      : rowLabel.text}
                  </p>
                </>
              );
              return (
                <li key={row.group_id ?? "direct"} className="py-3 first:pt-0 last:pb-0">
                  {row.group_id ? (
                    <Link
                      href={`/groups/${row.group_id}`}
                      className="block hover:opacity-80 transition-opacity"
                    >
                      {inner}
                    </Link>
                  ) : (
                    inner
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-600" />
          Shared Activity History
        </h3>
        <ActivityFeed activities={activities} extraFriendNames={[friend.name]} />
      </div>

      <UpiQrDialog
        isOpen={isQrOpen}
        onClose={() => setIsQrOpen(false)}
        receiverName={friend.name}
        upiId={friend.upi_id}
        amount={inrOweAmount}
        currency="INR"
        upiLink={upi_link}
        paymentNote="Fairshare 1:1"
        onRecordSettlement={() => {
          setIsQrOpen(false);
          setIsSettleOpen(true);
        }}
      />

      <SettleUpModal
        isOpen={isSettleOpen}
        onClose={() => setIsSettleOpen(false)}
        onSubmit={handleSettle}
        members={[{ id: friend.id, name: friend.name, upi_id: friend.upi_id }]}
        currentUserId={currentUser?.id}
        preselectedReceiverId={friend.id}
        prefilledAmount={
          activeCurrencies.length === 1 ? Math.abs(Number(activeCurrencies[0][1])) : undefined
        }
        currency={settleCurrency}
      />
    </div>
  );
}
