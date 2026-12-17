import { localStore } from "./localStore";
import { detectBrowserTimezone } from "./timezone";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export class ApiError extends Error {
  code: "NETWORK" | "HTTP";

  constructor(message: string, code: "NETWORK" | "HTTP") {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

function emitBackendStatus(ok: boolean) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("fairshare-backend-status", { detail: { ok } }));
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("fairshare_token");
}

export function setToken(token: string) {
  if (typeof window !== "undefined") {
    localStorage.setItem("fairshare_token", token);
  }
}

export function clearToken() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("fairshare_token");
    localStorage.removeItem("fairshare_user");
    localStorage.removeItem("fairshare_is_guest");
  }
}

export function getCurrentUserStored() {
  if (typeof window === "undefined") return null;
  const user = localStorage.getItem("fairshare_user");
  return user ? JSON.parse(user) : null;
}

export function setCurrentUserStored(user: any) {
  if (typeof window !== "undefined") {
    localStorage.setItem("fairshare_user", JSON.stringify(user));
  }
}

export function isGuestMode(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("fairshare_is_guest") === "true";
}

export function enableGuestMode() {
  if (typeof window !== "undefined") {
    localStorage.setItem("fairshare_is_guest", "true");
    localStorage.setItem("fairshare_token", "guest-token");
    localStorage.setItem(
      "fairshare_user",
      JSON.stringify({
        id: "guest-user",
        name: "Guest User",
        is_guest: true,
        email: null,
      })
    );
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Client-Timezone": detectBrowserTimezone(),
    ...(options.headers as Record<string, string>),
  };

  if (token && token !== "guest-token") {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });
    emitBackendStatus(true);
  } catch {
    emitBackendStatus(false);
    throw new ApiError(
      "Cannot reach the Fairshare server. Check that the backend is running and try again.",
      "NETWORK"
    );
  }

  if (!res.ok) {
    let errorDetail = "An error occurred";
    try {
      const data = await res.json();
      errorDetail = data.detail || errorDetail;
    } catch {
      // ignore
    }
    throw new ApiError(errorDetail, "HTTP");
  }

  return res.json();
}

async function requestForm<T>(endpoint: string, form: FormData): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "X-Client-Timezone": detectBrowserTimezone(),
  };
  if (token && token !== "guest-token") {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${endpoint}`, { method: "POST", headers, body: form });
    emitBackendStatus(true);
  } catch {
    emitBackendStatus(false);
    throw new ApiError(
      "Cannot reach the Fairshare server. Check that the backend is running and try again.",
      "NETWORK"
    );
  }

  if (!res.ok) {
    let errorDetail = "An error occurred";
    try {
      const data = await res.json();
      errorDetail = data.detail || errorDetail;
    } catch {
      // ignore
    }
    throw new ApiError(errorDetail, "HTTP");
  }

  return res.json();
}

export const api = {
  register: (data: {
    name: string;
    username: string;
    email: string;
    password: string;
    upi_id?: string;
    merge_guest_data?: Record<string, unknown>;
  }) =>
    request<{ access_token: string; user: any }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  login: (data: { email: string; password: string }) =>
    request<{ access_token: string; user: any }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  me: async () => {
    if (isGuestMode()) return getCurrentUserStored();
    return request<any>("/auth/me");
  },
  updateProfile: async (data: {
    timezone?: string;
    upi_id?: string;
    name?: string;
    username?: string;
    venmo_handle?: string;
    cashapp_tag?: string;
    paypal_me?: string;
    revolut_tag?: string;
  }) => {
    if (isGuestMode()) {
      const user = getCurrentUserStored();
      if (user) setCurrentUserStored({ ...user, ...data });
      return getCurrentUserStored();
    }
    return request<any>("/auth/me", { method: "PATCH", body: JSON.stringify(data) });
  },
  lookupUser: async (query: string) => {
    if (isGuestMode()) return null;
    const q = encodeURIComponent(query.trim());
    return request<any>(`/auth/lookup?q=${q}`);
  },
  getUsers: async () => {
    if (isGuestMode()) return [];
    return request<any[]>("/auth/users");
  },
  getFriends: async () => {
    if (isGuestMode()) return localStore.getGuestFriends();
    return request<any[]>("/auth/friends");
  },
  getDashboardSummary: () => request<any>("/dashboard/summary"),

  createGhost: (data: { name: string; group_id?: string }) =>
    request<any>("/ghosts/create", { method: "POST", body: JSON.stringify(data) }),
  claimGhost: (data: { claim_code: string; email: string; password: string; name?: string }) =>
    request<{ access_token: string; user: any }>("/ghosts/claim", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  createGroup: async (data: { name: string; currency?: string; initial_member_ids?: string[] }) => {
    if (isGuestMode()) {
      return localStore.createGroup(data.name, data.currency);
    }
    return request<any>("/groups/", { method: "POST", body: JSON.stringify(data) });
  },
  getGroups: async () => {
    if (isGuestMode()) return localStore.getGroups();
    return request<any[]>("/groups/");
  },
  getGroup: async (id: string) => {
    if (isGuestMode()) return localStore.getGroup(id);
    return request<any>(`/groups/${id}`);
  },
  addMember: async (id: string, data: { user_id?: string; ghost_name?: string }) => {
    if (isGuestMode()) {
      return localStore.addMember(id, data.ghost_name || "New Member");
    }
    return request<any>(`/groups/${id}/members`, { method: "POST", body: JSON.stringify(data) });
  },
  removeMember: async (groupId: string, userId: string) => {
    if (isGuestMode()) {
      return localStore.removeMember(groupId, userId);
    }
    return request<any>(`/groups/${groupId}/members/${userId}`, { method: "DELETE" });
  },
  getGroupSimplifiedDebts: async (id: string) => {
    if (isGuestMode()) return localStore.getSimplifiedDebts(id);
    return request<any[]>(`/groups/${id}/simplified-debts`);
  },

  createExpense: async (data: any) => {
    if (isGuestMode()) return localStore.createExpense(data);
    return request<any>("/expenses/", { method: "POST", body: JSON.stringify(data) });
  },
  getExpenses: async (params?: { group_id?: string; friend_id?: string; q?: string }) => {
    if (isGuestMode()) return localStore.getExpenses(params);
    const queryParams: Record<string, string> = {};
    if (params?.group_id) queryParams.group_id = params.group_id;
    if (params?.friend_id) queryParams.friend_id = params.friend_id;
    if (params?.q?.trim()) queryParams.q = params.q.trim();
    const query = new URLSearchParams(queryParams).toString();
    return request<any[]>(`/expenses/${query ? `?${query}` : ""}`);
  },
  getExpense: (id: string) => request<any>(`/expenses/${id}`),
  updateExpense: (id: string, data: any) => {
    if (isGuestMode()) return localStore.updateExpense(id, data);
    return request<any>(`/expenses/${id}`, { method: "PUT", body: JSON.stringify(data) });
  },
  deleteExpense: async (id: string) => {
    if (isGuestMode()) return localStore.deleteExpense(id);
    return request<any>(`/expenses/${id}`, { method: "DELETE" });
  },

  createSettlement: async (data: {
    receiver_id: string;
    amount: number;
    currency?: string;
    group_id?: string;
    notes?: string;
    date?: string;
    status?: "confirmed" | "pending";
    payer_id?: string;
  }) => {
    if (isGuestMode()) return localStore.createSettlement(data);
    return request<any>("/settlements/", { method: "POST", body: JSON.stringify(data) });
  },
  confirmGuestSettlement: (settlementId: string) => localStore.confirmSettlement(settlementId),

  confirmSettlement: (settlementId: string) =>
    request<any>(`/settlements/${settlementId}/confirm`, { method: "POST" }),

  previewGroupInvite: (inviteCode: string) =>
    request<{ name: string; currency: string; member_count: number }>(
      `/groups/invite/${encodeURIComponent(inviteCode)}/preview`,
    ),
  getSettlements: async (groupId?: string) => {
    if (isGuestMode()) return localStore.getSettlements(groupId);
    return request<any[]>(`/settlements/${groupId ? `?group_id=${groupId}` : ""}`);
  },
  getFriendBalance: (friendId: string) =>
    request<any>(`/settlements/friend/${friendId}/balance`),
  getMyBalanceSummary: () => request<{ balances_by_currency: Record<string, number> }>(
    "/settlements/me/balance-summary"
  ),

  getGlobalActivities: async () => {
    if (isGuestMode()) return localStore.getActivities();
    return request<any[]>("/activities/");
  },
  getGroupActivities: async (groupId: string) => {
    if (isGuestMode()) return localStore.getActivities(groupId);
    return request<any[]>(`/activities/group/${groupId}`);
  },
  exportGroupAuditCsv: async (groupId: string) => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/activities/group/${groupId}/export.csv`, {
      headers: token && token !== "guest-token" ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new ApiError("Export failed", "HTTP");
    return res.blob();
  },
  getFriendActivities: (friendId: string) => request<any[]>(`/activities/friend/${friendId}`),

  exportData: async () => {
    if (isGuestMode()) return localStore.exportData();
    return request<any>("/data/export");
  },
  getGuestUsage: async () => {
    if (!isGuestMode()) return null;
    return localStore.getGuestUsage();
  },
  importData: async (payload: any) => {
    if (isGuestMode()) return localStore.importData(payload);
    return request<any>("/data/import", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getMyAnalytics: (months = 6) =>
    request<any>(`/analytics/me?months=${months}`),

  getAdminMetrics: async (adminKey: string) => {
    const res = await fetch(`${API_BASE}/admin/metrics`, {
      headers: { "X-Admin-Key": adminKey },
    });
    if (!res.ok) throw new ApiError("Admin request failed", "HTTP");
    return res.json();
  },

  getGroupByInviteCode: (inviteCode: string) =>
    request<any>(`/groups/invite/${encodeURIComponent(inviteCode)}`),

  joinGroupByInvite: (inviteCode: string) =>
    request<any>(`/groups/join/${encodeURIComponent(inviteCode)}`, { method: "POST" }),

  emailGroupInvite: (
    groupId: string,
    data: { email: string; message?: string },
  ) =>
    request<{ sent: boolean; detail: string; invite_url: string }>(
      `/groups/${groupId}/invite/email`,
      { method: "POST", body: JSON.stringify(data) },
    ),

  listRecurringExpenses: (groupId: string) =>
    request<any[]>(`/recurring-expenses/?group_id=${encodeURIComponent(groupId)}`),

  createRecurringExpense: (
    groupId: string,
    data: {
      description: string;
      amount: number;
      currency: string;
      payer_id: string;
      participant_ids: string[];
      interval_days: number;
    },
  ) =>
    request<any>(`/recurring-expenses/?group_id=${encodeURIComponent(groupId)}`, {
      method: "POST",
      body: JSON.stringify({
        description: data.description,
        amount: data.amount,
        currency: data.currency,
        payer_id: data.payer_id,
        participant_ids: data.participant_ids,
        interval_days: data.interval_days,
        split_type: "EQUAL",
      }),
    }),

  pauseRecurringExpense: (recurringId: string) =>
    request<any>(`/recurring-expenses/${recurringId}/pause`, { method: "POST" }),

  resumeRecurringExpense: (recurringId: string) =>
    request<any>(`/recurring-expenses/${recurringId}/resume`, { method: "POST" }),

  listExpenseComments: (expenseId: string) =>
    request<any[]>(`/expenses/${expenseId}/comments`),

  addExpenseComment: (expenseId: string, body: string) =>
    request<any>(`/expenses/${expenseId}/comments`, {
      method: "POST",
      body: JSON.stringify({ body }),
    }),

  getGuestExpenseComments: (expenseId: string) => localStore.listExpenseComments(expenseId),

  addGuestExpenseComment: (expenseId: string, body: string) =>
    localStore.addExpenseComment(expenseId, body),

  uploadExpenseReceipt: (expenseId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return requestForm<{ filename: string; url: string }>(`/expenses/${expenseId}/receipt`, form);
  },

  attachGuestReceipt: async (expenseId: string, file: File) => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read file"));
      reader.readAsDataURL(file);
    });
    return localStore.attachExpenseReceipt(expenseId, dataUrl);
  },

  expenseReceiptUrl: (expenseId: string) => `${API_BASE}/expenses/${expenseId}/receipt`,

  openExpenseReceipt: async (expenseId: string) => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/expenses/${expenseId}/receipt`, {
      headers: token && token !== "guest-token" ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new ApiError("Could not load receipt", "HTTP");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
  },

  // Multi-currency exchange rates
  getExchangeRates: (refresh = false) =>
    request<{ base_currency: string; rates: Record<string, number>; fetched_at: string }>(
      `/currencies/rates${refresh ? "?refresh=true" : ""}`
    ),

  convertCurrency: (data: { amount: number; from_currency: string; to_currency: string }) =>
    request<{
      amount: number;
      from_currency: string;
      to_currency: string;
      converted_amount: number;
      rate: number;
    }>("/currencies/convert", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Group budgets and alerts
  getGroupBudget: (groupId: string) =>
    request<{
      group_id: string;
      currency: string;
      budget_amount: number | null;
      total_spent: number;
      remaining_budget: number | null;
      percentage_used: number | null;
      trip_start_date: string | null;
      trip_end_date: string | null;
      total_days: number | null;
      days_elapsed: number | null;
      days_remaining: number | null;
      expected_daily_budget: number | null;
      actual_daily_spend: number | null;
      projected_total_spend: number | null;
      status: "NO_BUDGET" | "ON_TRACK" | "PACING_FAST" | "CRITICAL" | "OVER_BUDGET";
      alert_message: string | null;
    }>(`/groups/${groupId}/budget`),

  updateGroupBudget: (
    groupId: string,
    data: { budget_amount?: number | null; trip_start_date?: string | null; trip_end_date?: string | null }
  ) =>
    request<any>(`/groups/${groupId}/budget`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  // Expense Reactions & Audit Log Diffs
  toggleExpenseReaction: (expenseId: string, emoji: string) =>
    request<{ action: "added" | "removed"; emoji: string; user_id: string }>(
      `/expenses/${expenseId}/reactions`,
      { method: "POST", body: JSON.stringify({ emoji }) }
    ),

  getExpenseHistory: (expenseId: string) =>
    request<
      Array<{
        id: string;
        actor_id: string;
        actor_name: string;
        action: string;
        summary: string;
        diff: Record<string, { old: any; new: any }> | null;
        created_at: string;
      }>
    >(`/expenses/${expenseId}/history`),

  // Quick Add & Shortcuts
  quickAddExpense: (data: {
    text?: string;
    amount?: number;
    description?: string;
    group_id?: string;
    group_name?: string;
    currency?: string;
  }) =>
    request<any>("/quick-add/", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getGeminiToolDeclaration: () => request<any>("/quick-add/gemini-schema"),

  // CRDT Offline Sync
  syncCrdtBatch: (batch: { mutations: any[] }) =>
    request<{ results: Array<{ client_operation_id: string; entity_id: string; status: string; message?: string }>; server_time: string }>(
      "/sync/crdt",
      {
        method: "POST",
        body: JSON.stringify(batch),
      }
    ),

  // Settlement Reminder WhatsApp & Payment QR
  getSettlementReminderWhatsApp: (data: {
    friend_id: string;
    amount: number;
    currency?: string;
    group_name?: string;
    web_base_url?: string;
  }) =>
    request<{
      whatsapp_url: string;
      message_text: string;
      pay_url: string;
      payment_methods: Record<string, any>;
    }>("/settlements/reminder-whatsapp", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Trip Report & CSV Export
  getTripReport: (groupId: string) => request<any>(`/groups/${groupId}/trip-report`),

  downloadReportCsv: async (groupId: string) => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/groups/${groupId}/report.csv`, {
      headers: token && token !== "guest-token" ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new ApiError("Failed to download CSV", "HTTP");
    return res.blob();
  },

  // Multi-Payer Optimized Debt Graph & Batch Settlement
  getOptimizedDebtsGraph: () =>
    request<{
      user_id: string;
      baseline_transfer_count: number;
      optimized_transfer_count: number;
      transfers_saved: number;
      transfers: any[];
    }>("/settlements/optimized-graph"),

  createBatchSettlement: (settlements: Array<{
    group_id?: string;
    receiver_id: string;
    amount: number;
    currency?: string;
    notes?: string;
  }>) =>
    request<{ created_count: number; settlements: any[] }>("/settlements/batch", {
      method: "POST",
      body: JSON.stringify({ settlements }),
    }),

  // Push Notification Device Token
  registerDeviceToken: (token: string, platform = "web") =>
    request<any>("/notifications/tokens", {
      method: "POST",
      body: JSON.stringify({ token, platform }),
    }),

  unregisterDeviceToken: (token: string) =>
    request<any>(`/notifications/tokens/${encodeURIComponent(token)}`, {
      method: "DELETE",
    }),
};
