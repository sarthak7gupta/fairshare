"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  Plus,
  Coins,
  History,
  Sparkles,
  UserPlus,
  ArrowRightLeft,
  Trash2,
  Edit,
  UserMinus,
  Search,
  FileDown,
  Download,
} from "lucide-react";
import { api, ApiError, getCurrentUserStored, getToken, isGuestMode } from "@/lib/api";
import { formatExpensePayersLabel } from "@fairshare/core";
import { currencySymbol, formatMoney } from "@/lib/currency";
import { matchesExpenseSearch } from "@fairshare/core";
import { transactionsInGroup, type GuestUsageSnapshot } from "@/lib/guestLimits";
import { computeUserNetBalanceInGroupByCurrency, formatMemberNetBalanceLabel } from "@/lib/groupBalance";
import { GuestUsageBanner } from "@/components/GuestUsageBanner";
import { ExpenseModal, ExpenseValidationBanner } from "@/components/ExpenseModal";
import { SettleUpModal } from "@/components/SettleUpModal";
import { DebtSimplificationVisualizer } from "@/components/DebtSimplificationVisualizer";
import { FirstExpenseGuide } from "@/components/FirstExpenseGuide";
import { GroupInvitePanel, GroupRecurringPanel } from "@/components/GroupExtrasPanels";
import { ExpenseCommentsPanel, ExpenseReceiptActions } from "@/components/ExpenseExtras";
import { GroupBudgetCard } from "@/components/GroupBudgetCard";
import { ExpenseReactionsBar } from "@/components/ExpenseReactionsBar";
import { ExpenseAuditModal } from "@/components/ExpenseAuditModal";
import { generateTripReportPdf } from "@/lib/tripReportPdf";
import { subscribeToChannel } from "@/lib/realtime";

export default function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const resolvedParams = use(params);
  const groupId = resolvedParams.id;

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [group, setGroup] = useState<any>(null);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [simplifiedTransfers, setSimplifiedTransfers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseValidationError, setExpenseValidationError] = useState<string | null>(null);
  const [editingExpense, setEditingExpense] = useState<any>(null);
  const [auditExpense, setAuditExpense] = useState<{ id: string; description: string } | null>(null);
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [settlePreselectedReceiver, setSettlePreselectedReceiver] = useState<string | undefined>();
  const [settlePrefilledAmount, setSettlePrefilledAmount] = useState<number | undefined>();

  // Add Member Modal state
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [memberQuery, setMemberQuery] = useState("");
  const [showGhostConfirm, setShowGhostConfirm] = useState(false);
  const [addMemberLoading, setAddMemberLoading] = useState(false);
  const [expenseSearch, setExpenseSearch] = useState("");
  const [guestUsage, setGuestUsage] = useState<GuestUsageSnapshot | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.push("/");
      return;
    }
    setCurrentUser(getCurrentUserStored());
    loadGroupData();

    // Subscribe to live WebSocket / SSE channel for this group
    const unsubscribe = subscribeToChannel(`group:${groupId}`, (event) => {
      // Reload on expense or settlement updates
      loadGroupData();
    });

    return () => {
      unsubscribe();
    };
  }, [groupId, router]);

  useEffect(() => {
    if (isGuestMode() || !groupId) return;
    const handle = setTimeout(() => {
      void api
        .getExpenses({
          group_id: groupId,
          q: expenseSearch.trim() || undefined,
        })
        .then(setExpenses)
        .catch(() => {});
    }, 250);
    return () => clearTimeout(handle);
  }, [expenseSearch, groupId]);

  const loadGroupData = async () => {
    try {
      setLoading(true);
      const [grp, exps, sets, transfers] = await Promise.all([
        api.getGroup(groupId),
        api.getExpenses({
          group_id: groupId,
          q: !isGuestMode() && expenseSearch.trim() ? expenseSearch.trim() : undefined,
        }),
        api.getSettlements(groupId),
        api.getGroupSimplifiedDebts(groupId),
      ]);
      setGroup(grp);
      setExpenses(exps);
      setSettlements(sets);
      setSimplifiedTransfers(transfers);
    } catch (err) {
      console.error("Error loading group:", err);
    } finally {
      setLoading(false);
      if (isGuestMode()) {
        setGuestUsage(await api.getGuestUsage());
      } else {
        setGuestUsage(null);
      }
    }
  };

  const handleExpenseSubmit = async (data: any) => {
    if (editingExpense) {
      await api.updateExpense(editingExpense.id, data);
      setEditingExpense(null);
    } else {
      await api.createExpense({ ...data, group_id: groupId });
    }
    await loadGroupData();
  };

  const handleDeleteExpense = async (id: string) => {
    if (confirm("Are you sure you want to delete this expense? This action is recorded in the audit trail.")) {
      await api.deleteExpense(id);
      await loadGroupData();
    }
  };

  const handleSettleSubmit = async (data: any) => {
    await api.createSettlement({ ...data, group_id: groupId });
    await loadGroupData();
  };

  const handleExportPdf = async () => {
    try {
      const report = await api.getTripReport(groupId);
      generateTripReportPdf(report);
    } catch (err) {
      alert("Failed to generate PDF report");
    }
  };

  const handleExportCsv = async () => {
    try {
      const blob = await api.downloadReportCsv(groupId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fairshare-${(group?.name || "group").replace(/\s+/g, "-").toLowerCase()}-report.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to download CSV report");
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = memberQuery.trim();
    if (!q) return;
    setAddMemberLoading(true);
    setShowGhostConfirm(false);
    try {
      if (isGuestMode()) {
        await api.addMember(groupId, { ghost_name: q });
        setMemberQuery("");
        setIsAddMemberOpen(false);
        await loadGroupData();
        return;
      }
      try {
        const found = await api.lookupUser(q);
        await api.addMember(groupId, { user_id: found.id });
        setMemberQuery("");
        setIsAddMemberOpen(false);
        await loadGroupData();
      } catch (err: unknown) {
        if (err instanceof ApiError && err.message === "User not found") {
          setShowGhostConfirm(true);
          return;
        }
        throw err;
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to add member");
    } finally {
      setAddMemberLoading(false);
    }
  };

  const handleAddPlaceholderMember = async () => {
    const q = memberQuery.trim();
    if (!q) return;
    const displayName = q.includes("@") ? q.split("@")[0] : q;
    setAddMemberLoading(true);
    try {
      await api.addMember(groupId, { ghost_name: displayName });
      setMemberQuery("");
      setShowGhostConfirm(false);
      setIsAddMemberOpen(false);
      await loadGroupData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to add member");
    } finally {
      setAddMemberLoading(false);
    }
  };

  const handleRemoveMember = async (userId: string, userName: string) => {
    if (
      !confirm(
        `Remove ${userName} from this group? Past expenses stay on record; balances with them remain until settled.`
      )
    ) {
      return;
    }
    try {
      await api.removeMember(groupId, userId);
      if (userId === currentUser?.id) {
        router.push("/dashboard");
        return;
      }
      await loadGroupData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to remove member");
    }
  };

  if (loading || !group) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-[var(--md-muted)]">
        <Coins className="w-8 h-8 animate-spin text-[var(--md-green)] mb-3" />
        <p className="text-sm">Loading group data...</p>
      </div>
    );
  }

  const memberList = group.members.map((gm: any) => ({
    id: gm.user.id,
    name: gm.user.name,
    username: gm.user.username,
    upi_id: gm.user.upi_id,
    is_ghost: gm.user.is_ghost,
    claim_code: gm.user.claim_code,
  }));

  const filteredExpenses = isGuestMode()
    ? expenses.filter((exp) =>
        matchesExpenseSearch(exp.description, exp.notes, expenseSearch),
      )
    : expenses;

  const memberNetByUserId: Record<string, Record<string, number>> = {};
  for (const gm of group.members) {
    memberNetByUserId[gm.user.id] = computeUserNetBalanceInGroupByCurrency(
      gm.user.id,
      expenses,
      settlements,
      group.currency
    );
  }

  const pendingSettlements = settlements.filter(
    (s) => (s.status ?? "confirmed") === "pending",
  );

  const sym = currencySymbol(group.currency);

  const labelUser = (userId: string, name: string) =>
    userId === currentUser?.id ? "You" : name;

  return (
    <div className="space-y-6 animate-fade-in">
      {isGuestMode() && guestUsage && (
        <GuestUsageBanner
          groupCount={guestUsage.groupCount}
          transactionCount={transactionsInGroup(guestUsage, groupId)}
          transactionHint="this group"
        />
      )}
      {/* Top Ledger Header */}
      <div className="md-card rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl md-display tracking-tight">
                {group.name}
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase">
                {group.currency}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {group.members.length} members • Created {new Date(group.created_at).toLocaleDateString()}
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2">
            <ExpenseValidationBanner message={expenseValidationError} />
            <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/groups/${groupId}/activity`}
              className="md-btn-secondary text-xs py-2"
            >
              <History className="w-3.5 h-3.5" />
              Audit Log
            </Link>

            <button
              type="button"
              onClick={handleExportPdf}
              className="md-btn-secondary text-xs py-2"
              title="Download branded Trip PDF Report"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-500" />
              PDF Report
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="md-btn-secondary text-xs py-2"
              title="Export report CSV for Excel/Sheets"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              CSV
            </button>

            <button
              onClick={() => setIsAddMemberOpen(true)}
              className="md-btn-secondary text-xs py-2"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Member
            </button>

            <button
              onClick={() => {
                setSettlePreselectedReceiver(undefined);
                setSettlePrefilledAmount(undefined);
                setIsSettleModalOpen(true);
              }}
              className="md-btn-secondary text-xs py-2"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-blue-500" />
              Settle Up
            </button>

            <button
              onClick={() => {
                setEditingExpense(null);
                setIsExpenseModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 md-btn-green text-xs font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Expense
            </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Expenses on left, debt simplifier on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          <GroupBudgetCard groupId={groupId} groupCurrency={group?.currency} />

          {/* Expenses Table */}
          <div className="space-y-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between gap-2 flex-wrap">
              <span>
                Expenses ({filteredExpenses.length}
                {expenseSearch ? ` / ${expenses.length}` : ""})
              </span>
              {expenses.length > 0 && (
                <label className="relative flex items-center normal-case font-normal">
                  <Search className="w-3.5 h-3.5 absolute left-2 text-slate-400" />
                  <input
                    type="search"
                    value={expenseSearch}
                    onChange={(e) => setExpenseSearch(e.target.value)}
                    placeholder="Search (chai, rapido…)"
                    className="pl-7 pr-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 w-44 sm:w-52"
                  />
                </label>
              )}
            </h2>

            {expenses.length === 0 ? (
              <div className="p-8 text-center md-card rounded-xl">
                <Coins className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-1">
                  No expenses recorded
                </p>
                <FirstExpenseGuide
                  mode="empty-state"
                  currency={group.currency}
                  onStart={() => {
                    setEditingExpense(null);
                    setIsExpenseModalOpen(true);
                  }}
                />
              </div>
            ) : filteredExpenses.length === 0 ? (
              <div className="p-6 text-center md-card rounded-xl text-sm text-slate-500">
                No expenses match “{expenseSearch}”.
              </div>
            ) : (
              <div className="md-card rounded-xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-sm">
                {filteredExpenses.map((exp) => {
                  const isPayer =
                    exp.payers?.some((p: { user_id: string }) => p.user_id === currentUser?.id) ||
                    exp.payer_id === currentUser?.id;
                  const payerLabel = formatExpensePayersLabel(exp, (uid, fb) => {
                    if (uid === currentUser?.id) return "You";
                    const m = group.members?.find((x: { user: { id: string; name: string } }) => x.user.id === uid);
                    return m?.user.name ?? fb ?? "Someone";
                  });
                  const userSplit = exp.splits.find((s: any) => s.user_id === currentUser?.id);

                  return (
                    <div
                      key={exp.id}
                      className="p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          <span>{new Date(exp.date).getDate()}</span>
                          <span className="text-[9px] uppercase font-normal text-slate-400">
                            {new Date(exp.date).toLocaleString(undefined, { month: "short" })}
                          </span>
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                              {exp.description}
                            </span>
                            <span className="font-mono text-[9px] uppercase px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                              {exp.split_type}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {payerLabel} paid{" "}
                            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                              {exp.currency === "INR"
                                ? formatMoney(exp.amount, "INR")
                                : `${exp.currency} ${exp.amount.toFixed(2)}`}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-[11px] text-slate-400">Your share</p>
                          <p
                            className={`font-mono tabular-nums text-xs font-bold ${
                              isPayer
                                ? "text-emerald-600 dark:text-emerald-400"
                                : userSplit
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-slate-500"
                            }`}
                          >
                            {isPayer
                              ? `+${exp.currency} ${(exp.amount - (userSplit?.amount || 0)).toFixed(2)}`
                              : userSplit
                              ? `-${exp.currency} ${userSplit.amount.toFixed(2)}`
                              : "Not involved"}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setAuditExpense({ id: exp.id, description: exp.description })}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                            title="View edit history"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingExpense(exp);
                              setIsExpenseModalOpen(true);
                            }}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                            title="Edit expense"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteExpense(exp.id)}
                            className="p-1 text-slate-400 hover:text-rose-500 transition-colors"
                            title="Delete expense"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      </div>
                      <ExpenseReactionsBar
                        expenseId={exp.id}
                        initialReactions={exp.reactions}
                        currentUserId={currentUser?.id}
                      />
                      <ExpenseReceiptActions
                        expenseId={exp.id}
                        hasReceipt={Boolean(exp.receipt_filename)}
                        guestReceiptUrl={exp.receipt_data_url}
                        onUploaded={() => void loadGroupData()}
                      />
                      <ExpenseCommentsPanel expenseId={exp.id} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {pendingSettlements.length > 0 ? (
            <div className="md-card rounded-xl p-4 shadow-sm border border-amber-200/80 dark:border-amber-900/40">
              <h2 className="text-sm font-bold uppercase tracking-wider text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4" />
                Pending settlements ({pendingSettlements.length})
              </h2>
              <p className="text-[11px] text-slate-500 mt-1 mb-3">
                Honor-system payments — not included in balances or simplified debts until confirmed.
              </p>
              <ul className="space-y-2">
                {pendingSettlements.map((st) => (
                  <li
                    key={st.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs rounded-lg bg-amber-50/80 dark:bg-amber-950/20 px-3 py-2"
                  >
                    <span>
                      {labelUser(st.payer_id, st.payer?.name ?? "Someone")} →{" "}
                      {labelUser(st.receiver_id, st.receiver?.name ?? "Someone")}:{" "}
                      <span className="font-mono font-semibold">
                        {formatMoney(st.amount, st.currency || group.currency)}
                      </span>
                    </span>
                    {(() => {
                      const canConfirm =
                        isGuestMode() ||
                        st.payer_id === currentUser?.id ||
                        st.receiver_id === currentUser?.id;
                      if (!canConfirm) {
                        return (
                          <span className="text-[10px] font-semibold uppercase text-amber-700 dark:text-amber-300">
                            Pending
                          </span>
                        );
                      }
                      return (
                        <button
                          type="button"
                          className="md-btn-secondary text-[10px] py-1 px-2"
                          onClick={() =>
                            void (
                              isGuestMode()
                                ? api.confirmGuestSettlement(st.id)
                                : api.confirmSettlement(st.id)
                            ).then(() => loadGroupData())
                          }
                        >
                          Confirm
                        </button>
                      );
                    })()}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="space-y-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600" />
              Members ({group.members.length})
            </h2>

            <div className="md-card rounded-xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-sm">
              {group.members.map((gm: any) => {
                  const u = gm.user;
                  const netByCur = memberNetByUserId[u.id] ?? {};
                  const netInfo = formatMemberNetBalanceLabel(netByCur, group.currency);
                  const memberDebts = simplifiedTransfers.filter(
                    (t: any) => t.from_user.id === u.id || t.to_user.id === u.id
                  );
                  const canRemove = group.members.length > 1;
                  return (
                    <div
                      key={gm.user_id ?? gm.id ?? u.id}
                      className="p-3 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                        <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-700 dark:text-slate-300 shrink-0 mt-0.5">
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {labelUser(u.id, u.name)}
                                {u.username && (
                                  <span className="text-[10px] font-normal text-slate-400 ml-1.5">@{u.username}</span>
                                )}
                              </p>
                              <p
                                className={`text-[11px] mt-0.5 ${
                                  netInfo.tone === "credit"
                                    ? "text-emerald-600"
                                    : netInfo.tone === "debt"
                                      ? "text-rose-600"
                                      : netInfo.tone === "mixed"
                                        ? "text-slate-700 dark:text-slate-300"
                                      : "text-slate-400"
                                }`}
                              >
                                {netInfo.text}
                              </p>
                            </div>
                            {canRemove && (
                              <button
                                type="button"
                                onClick={() => void handleRemoveMember(u.id, u.name)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors shrink-0"
                                title="Remove from group"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          {memberDebts.length > 0 && (
                            <ul className="mt-2 space-y-0.5">
                              {memberDebts.map((t: any, idx: number) => {
                                const amt = `${sym}${Number(t.amount).toFixed(2)}`;
                                if (t.from_user.id === u.id) {
                                  return (
                                    <li key={idx} className="text-[10px] text-slate-500 flex items-center gap-1">
                                      <ArrowRightLeft className="w-3 h-3 shrink-0" />
                                      owes {labelUser(t.to_user.id, t.to_user.name)} {amt}
                                    </li>
                                  );
                                }
                                return (
                                  <li key={idx} className="text-[10px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                                    <ArrowRightLeft className="w-3 h-3 shrink-0" />
                                    {labelUser(t.from_user.id, t.from_user.name)} owes {amt}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                          {u.is_ghost && (
                            <div className="flex items-center gap-1 mt-1">
                              <span className="text-[9px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1 py-0.2 rounded font-mono">
                                {u.claim_code ? "Ghost" : "Local Member"}
                              </span>
                              {u.claim_code && (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  /claim/{u.claim_code.slice(0, 8)}...
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>

        {/* Right Column (4 cols): Min-Cash-Flow Simplifier */}
        <div className="lg:col-span-4 space-y-3">
          <div className="md-card rounded-xl p-4 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              Simplified Debts
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Smart Debt Simplification collapses intermediaries into minimal direct transfers.
            </p>

            <DebtSimplificationVisualizer
              transfers={simplifiedTransfers}
              currentUserId={currentUser?.id}
              groupName={group?.name}
              onSettleClick={(t) => {
                setSettlePreselectedReceiver(t.to_user.id);
                setSettlePrefilledAmount(t.amount);
                setIsSettleModalOpen(true);
              }}
            />
          </div>

          <div className="md-card rounded-xl p-4 shadow-sm space-y-6">
            <GroupInvitePanel groupId={groupId} inviteCode={group.invite_code} />
            <GroupRecurringPanel
              groupId={groupId}
              currency={group.currency}
              payerId={currentUser?.id ?? ""}
              participantIds={group.members.map((m: { user_id: string }) => m.user_id)}
            />
          </div>
        </div>
      </div>

      {/* Modals */}
      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => {
          setIsExpenseModalOpen(false);
          setEditingExpense(null);
          setExpenseValidationError(null);
        }}
        onSubmit={handleExpenseSubmit}
        members={memberList}
        currentUserId={currentUser?.id}
        defaultCurrency={group.currency}
        initialData={editingExpense}
        isFirstExpense={expenses.length === 0}
        onValidationError={setExpenseValidationError}
      />

      <SettleUpModal
        isOpen={isSettleModalOpen}
        onClose={() => setIsSettleModalOpen(false)}
        onSubmit={handleSettleSubmit}
        members={memberList}
        currentUserId={currentUser?.id}
        preselectedReceiverId={settlePreselectedReceiver}
        prefilledAmount={settlePrefilledAmount}
        currency={group.currency}
        groupName={group.name}
      />

      {/* Add Member Modal */}
      {isAddMemberOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="md-card-raised p-6 max-w-sm w-full relative">
            <h3 className="text-base md-display mb-1">Add Member to Group</h3>
            <p className="text-xs text-[var(--md-muted)] mb-4">
              {isGuestMode()
                ? "Enter a name for a local member."
                : "Search by username or email for a registered user."}
            </p>

            {showGhostConfirm ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  No account found for <span className="font-mono font-semibold">{memberQuery.trim()}</span>.
                  Add them as a placeholder member anyway? They can claim their account later.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowGhostConfirm(false)}
                    className="flex-1 md-btn-secondary text-xs py-2"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={addMemberLoading}
                    onClick={() => void handleAddPlaceholderMember()}
                    className="flex-1 md-btn-green text-xs py-2 disabled:opacity-50"
                  >
                    {addMemberLoading ? "Adding..." : "Add anyway"}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAddMember} className="space-y-4">
                <div>
                  <label className="md-label" htmlFor="member-query">
                    {isGuestMode() ? "Member name" : "Username or email"}
                  </label>
                  <input
                    id="member-query"
                    type="text"
                    value={memberQuery}
                    onChange={(e) => setMemberQuery(e.target.value)}
                    placeholder={isGuestMode() ? "e.g. David" : "alice or alice@example.com"}
                    className="md-input text-sm"
                    required
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddMemberOpen(false);
                      setShowGhostConfirm(false);
                      setMemberQuery("");
                    }}
                    className="flex-1 md-btn-secondary text-xs py-2"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addMemberLoading}
                    className="flex-1 md-btn-green text-xs py-2 disabled:opacity-50"
                  >
                    {addMemberLoading ? "Adding..." : "Add Member"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {auditExpense && (
        <ExpenseAuditModal
          isOpen={Boolean(auditExpense)}
          onClose={() => setAuditExpense(null)}
          expenseId={auditExpense.id}
          expenseDescription={auditExpense.description}
        />
      )}
    </div>
  );
}
