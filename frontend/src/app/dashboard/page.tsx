"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Coins,
  History,
  Layers,
  Plus,
  UserPlus,
  Users,
} from "lucide-react";
import { api, getCurrentUserStored, getToken, isGuestMode } from "@/lib/api";
import type { GuestUsageSnapshot } from "@/lib/guestLimits";
import { DEFAULT_CURRENCY, CURRENCY_OPTIONS, getSavedCurrency } from "@/lib/currency";
import { getSavedLanguage } from "@/lib/i18n";
import { isLowDataMode } from "@/lib/lowData";
import { getSavedTimezone } from "@/lib/timezone";
import {
  computeUserNetBalanceInGroupByCurrency,
  formatNetBalanceLabel,
  mergeBalancesByCurrency,
} from "@/lib/groupBalance";
import { ActivityFeed } from "@/components/ActivityFeed";
import { GuestUsageBanner } from "@/components/GuestUsageBanner";
import { ExpenseModal, ExpenseValidationBanner } from "@/components/ExpenseModal";
import { ExpenseTarget, NewExpenseTargetModal } from "@/components/NewExpenseTargetModal";
import { BatchSettleUpModal } from "@/components/BatchSettleUpModal";

export default function Dashboard() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<ReturnType<typeof getCurrentUserStored>>(null);
  const [groups, setGroups] = useState<any[]>([]);
  const [groupNetBalances, setGroupNetBalances] = useState<Record<string, Record<string, number>>>({});
  const [friendNetBalances, setFriendNetBalances] = useState<Record<string, Record<string, number>>>({});
  const [overallNet, setOverallNet] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupCurrency, setGroupCurrency] = useState(DEFAULT_CURRENCY);
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [createGroupLoading, setCreateGroupLoading] = useState(false);
  const [isBatchSettleOpen, setIsBatchSettleOpen] = useState(false);
  const [isExpensePickerOpen, setIsExpensePickerOpen] = useState(false);
  const [expenseTarget, setExpenseTarget] = useState<ExpenseTarget | null>(null);
  const [expenseValidationError, setExpenseValidationError] = useState<string | null>(null);
  const [lowData, setLowData] = useState(false);
  const [guestUsage, setGuestUsage] = useState<GuestUsageSnapshot | null>(null);

  const refreshGuestUsage = async () => {
    if (!isGuestMode()) {
      setGuestUsage(null);
      return;
    }
    setGuestUsage(await api.getGuestUsage());
  };

  useEffect(() => {
    setLowData(isLowDataMode());
    const onLow = () => setLowData(isLowDataMode());
    window.addEventListener("fairshare-low-data-changed", onLow);
    return () => window.removeEventListener("fairshare-low-data-changed", onLow);
  }, []);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/");
      return;
    }
    const u = getCurrentUserStored();
    setCurrentUser(u);
    setGroupCurrency(getSavedCurrency());
    void loadData(u?.id);
  }, [router]);

  const loadData = async (userId?: string) => {
    try {
      setLoading(true);
      if (!isGuestMode() && userId) {
        try {
          const summary = await api.getDashboardSummary();
          setGroups(summary.groups ?? []);
          setUsers(summary.friends ?? []);
          setOverallNet(summary.overall_net ?? {});
          setGroupNetBalances(summary.group_nets ?? {});
          setFriendNetBalances(summary.friend_nets ?? {});
          setActivities(summary.activities ?? []);
          return;
        } catch {
          /* fall back below */
        }
      }

      const [grpRes, userList, actRes] = await Promise.all([
        api.getGroups(),
        api.getFriends(),
        api.getGlobalActivities(),
      ]);
      setGroups(grpRes);
      const friendsList = userList.filter((x: { id: string }) => x.id !== userId);
      setUsers(friendsList);

      let computedGroupNets: Record<string, Record<string, number>> = {};
      if (userId && grpRes.length > 0) {
        const expensesByGroup = await Promise.all(
          grpRes.map((g: { id: string }) => api.getExpenses({ group_id: g.id }))
        );
        const settlementsByGroup = await Promise.all(
          grpRes.map((g: { id: string }) => api.getSettlements(g.id))
        );
        const nets: Record<string, Record<string, number>> = {};
        grpRes.forEach((g: { id: string; currency?: string }, i: number) => {
          nets[g.id] = computeUserNetBalanceInGroupByCurrency(
            userId,
            expensesByGroup[i],
            settlementsByGroup[i],
            g.currency || DEFAULT_CURRENCY
          );
        });
        computedGroupNets = nets;
        setGroupNetBalances(nets);
      } else {
        setGroupNetBalances({});
      }

      if (userId && !isGuestMode()) {
        try {
          const summary = await api.getMyBalanceSummary();
          setOverallNet(summary.balances_by_currency ?? {});
        } catch {
          setOverallNet({});
        }
      } else if (userId) {
        setOverallNet(mergeBalancesByCurrency(computedGroupNets));
      } else {
        setOverallNet({});
      }

      if (userId && friendsList.length > 0 && !isGuestMode()) {
        const balanceResults = await Promise.all(
          friendsList.map((u: { id: string }) => api.getFriendBalance(u.id).catch(() => null))
        );
        const friendNets: Record<string, Record<string, number>> = {};
        friendsList.forEach((u: { id: string }, i: number) => {
          const row = balanceResults[i];
          if (row?.balances_by_currency) friendNets[u.id] = row.balances_by_currency;
        });
        setFriendNetBalances(friendNets);
      } else {
        setFriendNetBalances({});
      }

      setActivities(actRes);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      void refreshGuestUsage();
    }
  };

  const expenseModalMembers = useMemo(() => {
    if (!expenseTarget || !currentUser) return [];
    if (expenseTarget.kind === "friend") {
      return [
        { id: currentUser.id, name: currentUser.name },
        { id: expenseTarget.friendId, name: expenseTarget.friendName },
      ];
    }
    const grp = groups.find((g) => g.id === expenseTarget.groupId);
    return (
      grp?.members?.map((gm: { user: { id: string; name: string } }) => ({
        id: gm.user.id,
        name: gm.user.name,
      })) ?? []
    );
  }, [expenseTarget, groups, currentUser]);

  const expenseDefaultCurrency =
    expenseTarget?.kind === "group"
      ? expenseTarget.currency
      : getSavedCurrency();

  const handleDashboardExpenseSubmit = async (data: Record<string, unknown>) => {
    if (!expenseTarget) return;
    const group_id = expenseTarget.kind === "group" ? expenseTarget.groupId : undefined;
    await api.createExpense({ ...data, group_id });
    setExpenseTarget(null);
    await loadData(currentUser?.id);
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    setCreateGroupLoading(true);
    try {
      const newGrp = await api.createGroup({
        name: groupName,
        currency: groupCurrency,
        initial_member_ids: selectedFriends,
      });
      setIsGroupModalOpen(false);
      setGroupName("");
      setSelectedFriends([]);
      await loadData(currentUser?.id);
      void refreshGuestUsage();
      router.push(`/groups/${newGrp.id}`);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to create group");
    } finally {
      setCreateGroupLoading(false);
    }
  };

  const balanceLang = getSavedLanguage();
  const visibleActivities = useMemo(
    () => (lowData ? activities.slice(0, 15) : activities),
    [activities, lowData],
  );

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center gap-3 text-[var(--md-muted)]">
        <Coins className="h-10 w-10 animate-pulse text-[var(--md-green)]" />
        <p className="text-sm font-semibold">Loading your dashboard…</p>
      </div>
    );
  }

  const overallLabel = formatNetBalanceLabel(overallNet, getSavedCurrency(), balanceLang);

  return (
    <div className="space-y-8">
      {currentUser?.is_guest && guestUsage && (
        <GuestUsageBanner
          groupCount={guestUsage.groupCount}
          transactionCount={guestUsage.peakTransactionsPerGroup}
          transactionHint={guestUsage.groupCount > 1 ? "max per group" : undefined}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md-display">Dashboard</h1>
          <p className="text-sm text-[var(--md-muted)] mt-1">
            Signed in as <span className="font-bold text-[var(--md-ink)]">{currentUser?.name}</span>
          </p>
        </div>
        <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
          <ExpenseValidationBanner message={expenseValidationError} />
          <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setIsExpensePickerOpen(true)}
            className="md-btn-green"
          >
            <Plus className="h-4 w-4" />
            New expense
          </button>
          <button type="button" onClick={() => setIsGroupModalOpen(true)} className="md-btn-primary">
            <Plus className="h-4 w-4" />
            New group
          </button>
          <button
            type="button"
            onClick={() => setIsBatchSettleOpen(true)}
            className="md-btn-secondary"
            title="Batch Settle debts across all groups"
          >
            <Layers className="h-4 w-4" />
            Batch settle
          </button>
          </div>
        </div>
      </div>

      <div className="md-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-[var(--md-muted)]">
            Overall net balance
          </p>
          <p className="text-xs text-[var(--md-muted)] mt-0.5">
            Every group and 1-on-1 expense you&apos;re in, by currency
          </p>
        </div>
        <p
          className={`text-lg sm:text-xl font-bold font-mono tabular-nums text-right leading-snug shrink-0 ${overallLabel.className}`}
        >
          {overallLabel.text}
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-8">
          <section className="space-y-3">
            <h2 className="text-sm font-black uppercase tracking-wider flex items-center gap-2 text-[var(--md-muted)]">
              <Users className="h-4 w-4 text-[var(--md-green)]" />
              Groups ({groups.length})
            </h2>
            {groups.length === 0 ? (
              <div className="md-card-raised p-10 text-center">
                <p className="font-bold">No groups yet</p>
                <p className="text-sm text-[var(--md-muted)] mt-2 mb-5">
                  Create a group to start logging expenses.
                </p>
                <button type="button" onClick={() => setIsGroupModalOpen(true)} className="md-btn-green">
                  Create first group
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {groups.map((grp) => {
                  const byCur = groupNetBalances[grp.id] ?? {};
                  const netLabel = formatNetBalanceLabel(byCur, grp.currency || DEFAULT_CURRENCY, balanceLang);
                  return (
                  <Link
                    key={grp.id}
                    href={`/groups/${grp.id}`}
                    className="md-card flex items-center justify-between p-4 hover:border-[var(--md-border-strong)] transition-colors group"
                  >
                    <div>
                      <p className="font-bold group-hover:text-[var(--md-green)] transition-colors">
                        {grp.name}
                      </p>
                      <p className="text-xs text-[var(--md-muted)] mt-0.5">
                        {grp.members?.length ?? 0} people · {grp.currency} ·{" "}
                        {new Date(grp.created_at).toLocaleDateString(undefined, {
                          timeZone: getSavedTimezone(),
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 pl-3">
                      <p
                        className={`text-sm font-bold font-mono tabular-nums text-right leading-tight ${netLabel.className}`}
                      >
                        {netLabel.text}
                      </p>
                      <ArrowRight className="h-5 w-5 text-[var(--md-muted)] group-hover:text-[var(--md-green)] transition-all" />
                    </div>
                  </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-black uppercase tracking-wider flex items-center gap-2 text-[var(--md-muted)]">
              <UserPlus className="h-4 w-4 text-[var(--md-green)]" />
              Friends
            </h2>
            {currentUser?.is_guest ? (
              <div className="md-card p-4 text-sm text-[var(--md-muted)]">
                Friend search is disabled in guest mode. Add members inside each group.
              </div>
            ) : users.length === 0 ? (
              <div className="md-card p-5 text-center text-sm text-[var(--md-muted)]">
                No other registered friends yet.
              </div>
            ) : (
              <div className="space-y-2">
                {users.map((u) => {
                  const byCur = friendNetBalances[u.id] ?? {};
                  const netLabel = formatNetBalanceLabel(byCur, getSavedCurrency(), balanceLang);
                  return (
                  <Link
                    key={u.id}
                    href={`/friends/${u.id}`}
                    className="md-card flex items-center justify-between p-3 hover:border-[var(--md-border-strong)] transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[var(--md-green-soft)] flex items-center justify-center font-bold text-xs text-[var(--md-green)]">
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-semibold text-sm group-hover:text-[var(--md-green)]">
                        {u.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 pl-3">
                      <p
                        className={`text-sm font-bold font-mono tabular-nums text-right leading-tight ${netLabel.className}`}
                      >
                        {netLabel.text}
                      </p>
                      <ArrowRight className="h-4 w-4 text-[var(--md-muted)]" />
                    </div>
                  </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wider flex items-center gap-2 text-[var(--md-muted)]">
              <History className="h-4 w-4 text-[var(--md-green)]" />
              Activity
            </h2>
            <Link href="/activity" className="text-xs font-bold text-[var(--md-green)] hover:underline">
              Full log
            </Link>
          </div>
          <ActivityFeed
            activities={visibleActivities.slice(0, lowData ? 10 : 8)}
            extraFriendNames={users.map((u: { name: string }) => u.name)}
            extraGroupNames={groups.map((g: { name: string }) => g.name)}
          />
        </div>
      </div>

      <NewExpenseTargetModal
        isOpen={isExpensePickerOpen}
        onClose={() => setIsExpensePickerOpen(false)}
        onSelect={(target) => {
          setIsExpensePickerOpen(false);
          setExpenseTarget(target);
        }}
        friends={users}
        groups={groups}
        showFriends
      />

      <ExpenseModal
        isOpen={Boolean(expenseTarget)}
        onClose={() => {
          setExpenseTarget(null);
          setExpenseValidationError(null);
        }}
        onSubmit={handleDashboardExpenseSubmit}
        members={expenseModalMembers}
        currentUserId={currentUser?.id ?? ""}
        defaultCurrency={expenseDefaultCurrency}
        onValidationError={setExpenseValidationError}
      />

      <BatchSettleUpModal
        isOpen={isBatchSettleOpen}
        onClose={() => setIsBatchSettleOpen(false)}
        onSettled={() => loadData(currentUser?.id)}
        currentUserId={currentUser?.id}
      />

      {isGroupModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50">
          <div className="md-card-raised w-full max-w-md p-6">
            <h3 className="text-xl md-display mb-4">New group</h3>
            <form onSubmit={handleCreateGroup} className="space-y-4">
              <div>
                <label className="md-label" htmlFor="grp-name">
                  Group name
                </label>
                <input
                  id="grp-name"
                  className="md-input"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="md-label" htmlFor="grp-curr">
                  Currency
                </label>
                <select
                  id="grp-curr"
                  className="md-input"
                  value={groupCurrency}
                  onChange={(e) => setGroupCurrency(e.target.value)}
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.symbol} {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              {users.length > 0 && !currentUser?.is_guest && (
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {users.map((u) => (
                    <label key={u.id} className="flex items-center gap-2 text-sm md-card p-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedFriends.includes(u.id)}
                        onChange={() => {
                          setSelectedFriends((prev) =>
                            prev.includes(u.id) ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                          );
                        }}
                      />
                      {u.name}
                    </label>
                  ))}
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsGroupModalOpen(false)} className="md-btn-secondary flex-1">
                  Cancel
                </button>
                <button type="submit" disabled={createGroupLoading} className="md-btn-primary flex-1">
                  {createGroupLoading ? "Creating…" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
