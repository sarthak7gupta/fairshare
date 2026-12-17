/**
 * Canonical guest (offline/local) vs registered account feature matrix.
 * Used for nav gating, tests, and docs/LLD — keep in sync with docs/GUEST-MODE.md.
 */
export const GUEST_CAPABILITIES = {
  groups: true,
  localPlaceholderMembers: true,
  expensesCreate: true,
  expensesDelete: true,
  expensesEdit: true,
  settlements: true,
  debtSimplification: true,
  activityFeed: true,
  activityCap: 50,
  jsonExportImport: true,
  mergeOnRegister: true,
  maxGroups: 10,
  maxTransactionsPerGroup: 100,
  /** Server-backed */
  analytics: false,
  auditCsvExport: false,
  friendBalancePages: false,
  userLookup: false,
  dashboardFriendList: false,
  upiProfile: false,
  usernameProfile: false,
  admin: false,
  /** Client weight */
  categorizerLexicon: false,
  fullI18nMoneyPhrases: false,
  lowDataMode: false,
} as const;

export type GuestCapability = keyof typeof GUEST_CAPABILITIES;

export function guestHas(cap: GuestCapability): boolean {
  return Boolean(GUEST_CAPABILITIES[cap]);
}
