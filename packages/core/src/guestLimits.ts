/** Guest localStorage quotas — keep in sync with docs/GUEST-MODE.md and landing copy. */
export const GUEST_STORAGE_LIMITS = {
  maxGroups: 10,
  /** Non-deleted expenses + settlements per group (or direct / 1:1 when group_id is null). */
  maxTransactionsPerGroup: 100,
} as const;

/** Signed-in free tier — generous but bounded (backend enforces the same numbers). */
export const ACCOUNT_FAIR_USE_LIMITS = {
  maxGroups: 200,
  /** Per-user expenses + settlements in each group (or direct / 1:1 bucket). */
  maxTransactionsPerScope: 5000,
} as const;

export function countGuestTransactionsInScope(
  expenses: Array<{ group_id: string | null; is_deleted?: boolean }>,
  settlements: Array<{ group_id: string | null }>,
  groupId: string | null,
): number {
  const inScope = (gid: string | null | undefined) => (gid ?? null) === groupId;
  const expenseCount = expenses.filter((e) => !e.is_deleted && inScope(e.group_id)).length;
  const settlementCount = settlements.filter((s) => inScope(s.group_id)).length;
  return expenseCount + settlementCount;
}

export function assertGuestGroupLimit(currentGroupCount: number): void {
  if (currentGroupCount >= GUEST_STORAGE_LIMITS.maxGroups) {
    throw new Error(
      `Guest mode limit: ${GUEST_STORAGE_LIMITS.maxGroups} groups max. Create a free account for higher limits (${ACCOUNT_FAIR_USE_LIMITS.maxGroups} groups).`,
    );
  }
}

export function assertGuestTransactionLimit(currentCount: number): void {
  if (currentCount >= GUEST_STORAGE_LIMITS.maxTransactionsPerGroup) {
    throw new Error(
      `Guest mode limit: ${GUEST_STORAGE_LIMITS.maxTransactionsPerGroup} expenses and settlements per group. Create a free account for higher per-group limits (${ACCOUNT_FAIR_USE_LIMITS.maxTransactionsPerScope}).`,
    );
  }
}

export function assertAccountGroupLimit(currentGroupCount: number): void {
  if (currentGroupCount >= ACCOUNT_FAIR_USE_LIMITS.maxGroups) {
    throw new Error(
      `Fair-use limit: ${ACCOUNT_FAIR_USE_LIMITS.maxGroups} groups max on a free account. Contact support if you need more.`,
    );
  }
}

export function assertAccountTransactionLimit(currentCount: number): void {
  if (currentCount >= ACCOUNT_FAIR_USE_LIMITS.maxTransactionsPerScope) {
    throw new Error(
      `Fair-use limit: ${ACCOUNT_FAIR_USE_LIMITS.maxTransactionsPerScope} expenses and settlements per group (or friend ledger). Contact support if you need more.`,
    );
  }
}

const DIRECT_SCOPE_KEY = "__direct__";

export type GuestUsageSnapshot = {
  groupCount: number;
  groupLimit: number;
  transactionLimit: number;
  /** Peak expenses + settlements in any single group (or direct bucket). */
  peakTransactionsPerGroup: number;
  transactionsByScopeKey: Record<string, number>;
};

export function scopeKeyForGroupId(groupId: string | null): string {
  return groupId ?? DIRECT_SCOPE_KEY;
}

export function computeGuestUsage(
  expenses: Array<{ group_id: string | null; is_deleted?: boolean }>,
  settlements: Array<{ group_id: string | null }>,
  groups: Array<{ id: string }>,
): GuestUsageSnapshot {
  const scopes = new Set<string | null>(groups.map((g) => g.id));
  if (
    expenses.some((e) => !e.is_deleted && e.group_id == null) ||
    settlements.some((s) => s.group_id == null)
  ) {
    scopes.add(null);
  }

  const transactionsByScopeKey: Record<string, number> = {};
  let peak = 0;
  for (const gid of scopes) {
    const key = scopeKeyForGroupId(gid);
    const count = countGuestTransactionsInScope(expenses, settlements, gid);
    transactionsByScopeKey[key] = count;
    peak = Math.max(peak, count);
  }

  return {
    groupCount: groups.length,
    groupLimit: GUEST_STORAGE_LIMITS.maxGroups,
    transactionLimit: GUEST_STORAGE_LIMITS.maxTransactionsPerGroup,
    peakTransactionsPerGroup: peak,
    transactionsByScopeKey,
  };
}

export function transactionsInGroup(usage: GuestUsageSnapshot, groupId: string | null): number {
  return usage.transactionsByScopeKey[scopeKeyForGroupId(groupId)] ?? 0;
}
