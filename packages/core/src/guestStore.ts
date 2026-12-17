import {
  type GuestData,
  type LocalActivity,
  type LocalExpense,
  type LocalGroup,
  type LocalSettlement,
} from "./guestLocal";
import { DEFAULT_CURRENCY } from "./currency";
import { normalizeExpenseDescription } from "./normalizeText";
import { matchesExpenseSearch } from "./searchNormalize";
import {
  assertGuestGroupLimit,
  assertGuestTransactionLimit,
  computeGuestUsage,
  countGuestTransactionsInScope,
  type GuestUsageSnapshot,
} from "./guestLimits";
import { simplifyLocalDebts } from "./simplifyDebts";
import { computePayerAmounts } from "./expensePayers";

export type { LocalGroup, LocalExpense, LocalSettlement, LocalActivity };

export type GuestStorageAdapter = {
  load: () => Promise<GuestData>;
  save: (data: GuestData) => Promise<void>;
};

export type GuestLocalStore = ReturnType<typeof createGuestLocalStore>;

export function createGuestLocalStore(storage: GuestStorageAdapter) {
  async function loadGuestData(): Promise<GuestData> {
    const data = await storage.load();
    if (!data.comments) data.comments = [];
    return data;
  }
  async function saveGuestData(data: GuestData): Promise<void> {
    await storage.save(data);
  }

return {
  getGroups: async (): Promise<LocalGroup[]> => {
    return (await loadGuestData()).groups;
  },

  getGroup: async (id: string): Promise<LocalGroup | null> => {
    const data = await loadGuestData();
    return data.groups.find((g) => g.id === id) || null;
  },

  createGroup: async (name: string, currency = DEFAULT_CURRENCY): Promise<LocalGroup> => {
    const data = await loadGuestData();
    assertGuestGroupLimit(data.groups.length);
    const newGroup: LocalGroup = {
      id: "local-grp-" + Date.now(),
      name,
      currency,
      created_by_id: "guest-user",
      created_at: new Date().toISOString(),
      members: [
        {
          user_id: "guest-user",
          odd_cents_count: 0,
          joined_at: new Date().toISOString(),
          user: { id: "guest-user", name: "You (Guest)", is_ghost: false },
        },
      ],
    };
    data.groups.push(newGroup);
    data.activities.unshift({
      id: "act-" + Date.now(),
      group_id: newGroup.id,
      actor_id: "guest-user",
      affected_user_ids: ["guest-user"],
      action: "GROUP_CREATED",
      summary: `You created local group '${name}'`,
      created_at: new Date().toISOString(),
      actor: { id: "guest-user", name: "You" },
    });
    await saveGuestData(data);
    return newGroup;
  },

  addMember: async (groupId: string, memberName: string) => {
    const data = await loadGuestData();
    const group = data.groups.find((g) => g.id === groupId);
    if (!group) throw new Error("Group not found");

    const newId = "local-mem-" + Date.now();
    group.members.push({
      user_id: newId,
      odd_cents_count: 0,
      joined_at: new Date().toISOString(),
      user: { id: newId, name: memberName, is_ghost: true },
    });

    data.activities.unshift({
      id: "act-" + Date.now(),
      group_id: groupId,
      actor_id: "guest-user",
      affected_user_ids: [newId],
      action: "MEMBER_JOINED",
      summary: `You added local member '${memberName}'`,
      created_at: new Date().toISOString(),
      actor: { id: "guest-user", name: "You" },
    });

    await saveGuestData(data);
    return group;
  },

  removeMember: async (groupId: string, userId: string) => {
    const data = await loadGuestData();
    const group = data.groups.find((g) => g.id === groupId);
    if (!group) throw new Error("Group not found");
    group.members = group.members.filter((m) => m.user_id !== userId);
    await saveGuestData(data);
    return group;
  },

  getExpenses: async (params?: { group_id?: string; friend_id?: string; q?: string }) => {
    const data = await loadGuestData();
    let exps = data.expenses.filter((e) => !e.is_deleted);
    if (params?.group_id) {
      exps = exps.filter((e) => e.group_id === params.group_id);
    } else if (params?.friend_id) {
      const fid = params.friend_id;
      exps = exps.filter((e) => {
        if (e.group_id) return false;
        const involved = new Set([
          e.payer_id,
          ...(e.payers?.map((p) => p.user_id) ?? []),
          ...e.splits.map((s) => s.user_id),
        ]);
        return involved.has("guest-user") && involved.has(fid);
      });
    }
    if (params?.q?.trim()) {
      exps = exps.filter((e) =>
        matchesExpenseSearch(e.description, e.notes, params.q!),
      );
    }
    return exps.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  },

  getGuestFriends: async (): Promise<Array<{ id: string; name: string }>> => {
    const data = await loadGuestData();
    const map = new Map<string, string>();
    for (const g of data.groups) {
      for (const m of g.members) {
        if (m.user_id !== "guest-user") map.set(m.user_id, m.user.name);
      }
    }
    for (const e of data.expenses) {
      if (e.is_deleted || e.group_id) continue;
      if (e.payer_id !== "guest-user") map.set(e.payer_id, e.payer.name);
      for (const s of e.splits) {
        if (s.user_id !== "guest-user") map.set(s.user_id, s.user.name);
      }
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  },

  createExpense: async (expData: any) => {
    const data = await loadGuestData();
    const group = expData.group_id
      ? data.groups.find((g) => g.id === expData.group_id)
      : null;
    const amount = expData.amount;
    const participantIds = expData.participant_ids || [];

    if (!expData.group_id && participantIds.length < 2) {
      throw new Error("1-on-1 expense needs you and a friend as participants");
    }

    const scopeGroupId: string | null = expData.group_id ?? null;
    const txCount = countGuestTransactionsInScope(data.expenses, data.settlements, scopeGroupId);
    assertGuestTransactionLimit(txCount);

    const splitData: Record<string, any> = expData.split_data || {};
    let splitsMap: Record<string, number> = {};

    if (expData.split_type === "EXACT" && splitData.exact) {
      splitsMap = Object.fromEntries(
        Object.entries(splitData.exact as Record<string, number>).map(([uid, v]) => [
          uid,
          Math.round(Number(v) * 100),
        ]),
      );
    } else {
      const totalCents = Math.round(amount * 100);
      const n = participantIds.length;
      const baseCents = Math.floor(totalCents / n);
      const remainder = totalCents % n;
      const participants = participantIds.map((uid: string) => {
        const gm = group?.members.find((m) => m.user_id === uid);
        return { uid, odd_cents_count: gm?.odd_cents_count || 0 };
      });
      participants.sort((a: any, b: any) => a.odd_cents_count - b.odd_cents_count);
      for (const p of participants) splitsMap[p.uid] = baseCents;
      for (let i = 0; i < remainder; i++) {
        splitsMap[participants[i].uid] += 1;
        const gm = group?.members.find((m) => m.user_id === participants[i].uid);
        if (gm) gm.odd_cents_count += 1;
      }
    }

    const resolveUser = (uid: string) => {
      if (uid === "guest-user") return { id: uid, name: "You (Guest)" };
      const gm = group?.members.find((m) => m.user_id === uid);
      if (gm) return gm.user;
      const fromDirect = data.expenses
        .flatMap((e) => e.splits.map((s) => s.user))
        .find((u) => u.id === uid);
      return fromDirect || { id: uid, name: uid };
    };

    const payerIds: string[] =
      expData.payer_ids?.length > 0
        ? expData.payer_ids
        : [expData.payer_id || "guest-user"];
    const payerType =
      payerIds.length > 1 ? expData.payer_type || "EQUAL" : "SINGLE";
    const payerAmounts = computePayerAmounts(
      expData.amount,
      payerIds,
      payerType,
      expData.payer_data,
    );
    const primaryPayerId = Object.entries(payerAmounts).sort((a, b) => b[1] - a[1])[0][0];
    const payer = resolveUser(primaryPayerId);

    const newExpense: LocalExpense = {
      id: "exp-" + Date.now(),
      group_id: expData.group_id ?? null,
      payer_id: primaryPayerId,
      payer_type: payerType,
      payer_data: expData.payer_data,
      description: normalizeExpenseDescription(expData.description),
      amount: expData.amount,
      currency: expData.currency || DEFAULT_CURRENCY,
      split_type: expData.split_type || "EQUAL",
      date: expData.date || new Date().toISOString(),
      notes: expData.notes,
      category: expData.category || "other",
      is_deleted: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      payer: { id: payer.id, name: payer.name },
      payers: payerIds.map((uid: string) => {
        const u = resolveUser(uid);
        return {
          id: "py-" + Math.random().toString(36).slice(2),
          user_id: uid,
          amount: payerAmounts[uid],
          user: { id: u.id, name: u.name },
        };
      }),
      splits: participantIds.map((uid: string) => {
        const u = resolveUser(uid);
        return {
          id: "sp-" + Math.random().toString(36).slice(2),
          user_id: uid,
          amount: (splitsMap[uid] || 0) / 100,
          user: { id: u.id, name: u.name },
        };
      }),
    };

    data.expenses.unshift(newExpense);
    data.activities.unshift({
      id: "act-" + Date.now(),
      group_id: expData.group_id ?? undefined,
      expense_id: newExpense.id,
      actor_id: "guest-user",
      affected_user_ids: participantIds,
      action: "EXPENSE_CREATED",
      summary: `You added '${newExpense.description}' (${newExpense.currency} ${newExpense.amount.toFixed(2)}) paid by ${
        payerIds.length > 1
          ? newExpense.payers!.map((p) => p.user.name).join(", ")
          : payer.name
      }`,
      created_at: new Date().toISOString(),
      actor: { id: "guest-user", name: "You" },
    });

    await saveGuestData(data);
    return newExpense;
  },

  updateExpense: async (id: string, expData: any) => {
    const data = await loadGuestData();
    const exp = data.expenses.find((e) => e.id === id && !e.is_deleted);
    if (!exp) throw new Error("Expense not found");

    const group = exp.group_id ? data.groups.find((g) => g.id === exp.group_id) : null;
    const amount = expData.amount;
    const participantIds = expData.participant_ids || [];

    if (!exp.group_id && participantIds.length < 2) {
      throw new Error("1-on-1 expense needs you and a friend as participants");
    }

    const splitData: Record<string, any> = expData.split_data || {};
    let splitsMap: Record<string, number> = {};

    if (expData.split_type === "EXACT" && splitData.exact) {
      splitsMap = Object.fromEntries(
        Object.entries(splitData.exact as Record<string, number>).map(([uid, v]) => [
          uid,
          Math.round(Number(v) * 100),
        ]),
      );
    } else {
      const totalCents = Math.round(amount * 100);
      const n = participantIds.length;
      const baseCents = Math.floor(totalCents / n);
      const remainder = totalCents % n;
      const participants = participantIds.map((uid: string) => {
        const gm = group?.members.find((m) => m.user_id === uid);
        return { uid, odd_cents_count: gm?.odd_cents_count || 0 };
      });
      participants.sort((a: { odd_cents_count: number }, b: { odd_cents_count: number }) =>
        a.odd_cents_count - b.odd_cents_count,
      );
      for (const p of participants) splitsMap[p.uid] = baseCents;
      for (let i = 0; i < remainder; i++) {
        splitsMap[participants[i].uid] += 1;
      }
    }

    const resolveUser = (uid: string) => {
      if (uid === "guest-user") return { id: uid, name: "You (Guest)" };
      const gm = group?.members.find((m) => m.user_id === uid);
      if (gm) return gm.user;
      const fromDirect = data.expenses
        .flatMap((e) => e.splits.map((s) => s.user))
        .find((u) => u.id === uid);
      return fromDirect || { id: uid, name: uid };
    };

    const payerIds: string[] =
      expData.payer_ids?.length > 0
        ? expData.payer_ids
        : [expData.payer_id || exp.payer_id];
    const payerType = payerIds.length > 1 ? expData.payer_type || "EQUAL" : "SINGLE";
    const payerAmounts = computePayerAmounts(
      expData.amount,
      payerIds,
      payerType,
      expData.payer_data,
    );
    const primaryPayerId = Object.entries(payerAmounts).sort((a, b) => b[1] - a[1])[0][0];
    const payer = resolveUser(primaryPayerId);
    const prevDescription = exp.description;

    exp.payer_id = primaryPayerId;
    exp.payer_type = payerType;
    exp.payer_data = expData.payer_data;
    exp.description = normalizeExpenseDescription(expData.description);
    exp.amount = expData.amount;
    exp.currency = expData.currency || exp.currency;
    exp.split_type = expData.split_type || "EQUAL";
    exp.date = expData.date || exp.date;
    exp.notes = expData.notes;
    exp.category = expData.category || exp.category || "other";
    exp.updated_at = new Date().toISOString();
    exp.payer = { id: payer.id, name: payer.name };
    exp.payers = payerIds.map((uid: string) => {
      const u = resolveUser(uid);
      return {
        id: "py-" + Math.random().toString(36).slice(2),
        user_id: uid,
        amount: payerAmounts[uid],
        user: { id: u.id, name: u.name },
      };
    });
    exp.splits = participantIds.map((uid: string) => {
      const u = resolveUser(uid);
      return {
        id: "sp-" + Math.random().toString(36).slice(2),
        user_id: uid,
        amount: (splitsMap[uid] || 0) / 100,
        user: { id: u.id, name: u.name },
      };
    });

    data.activities.unshift({
      id: "act-" + Date.now(),
      group_id: exp.group_id ?? undefined,
      expense_id: exp.id,
      actor_id: "guest-user",
      affected_user_ids: participantIds,
      action: "EXPENSE_UPDATED",
      summary: `You updated '${prevDescription}' → '${exp.description}' (${exp.currency} ${exp.amount.toFixed(2)})`,
      created_at: new Date().toISOString(),
      actor: { id: "guest-user", name: "You" },
    });

    await saveGuestData(data);
    return exp;
  },

  deleteExpense: async (id: string) => {
    const data = await loadGuestData();
    const exp = data.expenses.find((e) => e.id === id);
    if (exp) {
      exp.is_deleted = true;
      data.activities.unshift({
        id: "act-" + Date.now(),
        group_id: exp.group_id ?? undefined,
        expense_id: exp.id,
        actor_id: "guest-user",
        affected_user_ids: [exp.payer_id],
        action: "EXPENSE_DELETED",
        summary: `You deleted local expense '${exp.description}'`,
        created_at: new Date().toISOString(),
        actor: { id: "guest-user", name: "You" },
      });
      await saveGuestData(data);
    }
  },

  createSettlement: async (setData: any) => {
    const data = await loadGuestData();
    const scopeGroupId: string | null = setData.group_id ?? null;
    const txCount = countGuestTransactionsInScope(data.expenses, data.settlements, scopeGroupId);
    assertGuestTransactionLimit(txCount);
    const group = setData.group_id
      ? data.groups.find((g) => g.id === setData.group_id)
      : null;

    let payerId = "guest-user";
    let receiverId = setData.receiver_id as string;
    if (setData.payer_id && setData.payer_id !== "guest-user") {
      payerId = setData.payer_id;
      receiverId = "guest-user";
    }

    const resolveMember = (uid: string) =>
      group?.members.find((m) => m.user_id === uid)?.user ||
      data.expenses
        .flatMap((e) => [e.payer, ...e.splits.map((s) => s.user)])
        .find((u) => u.id === uid);

    const payerUser =
      payerId === "guest-user"
        ? { id: "guest-user", name: "You" }
        : resolveMember(payerId) || { id: payerId, name: "Member", is_ghost: true };
    const receiverUser =
      receiverId === "guest-user"
        ? { id: "guest-user", name: "You" }
        : resolveMember(receiverId) || {
            id: receiverId,
            name: "Recipient",
            is_ghost: true,
          };

    const status = setData.status === "pending" ? "pending" : "confirmed";

    const newSettlement: LocalSettlement = {
      id: "st-" + Date.now(),
      group_id: setData.group_id ?? null,
      payer_id: payerId,
      receiver_id: receiverId,
      amount: setData.amount,
      currency: setData.currency || DEFAULT_CURRENCY,
      date: setData.date || new Date().toISOString(),
      notes: setData.notes,
      status,
      record_type: payerId !== "guest-user" ? "received" : "pay",
      created_at: new Date().toISOString(),
      payer: { id: payerUser.id, name: payerUser.name },
      receiver: { id: receiverUser.id, name: receiverUser.name },
    };

    data.settlements.unshift(newSettlement);
    const counterpartyName =
      payerId === "guest-user" ? receiverUser.name : payerUser.name;
    data.activities.unshift({
      id: "act-" + Date.now(),
      group_id: setData.group_id ?? undefined,
      settlement_id: newSettlement.id,
      actor_id: "guest-user",
      affected_user_ids: [payerId, receiverId],
      action: "SETTLEMENT_RECORDED",
      summary:
        status === "pending"
          ? `Pending: ${newSettlement.currency} ${newSettlement.amount.toFixed(2)} with ${counterpartyName} (not applied to balances yet)`
          : payerId === "guest-user"
            ? `You settled ${newSettlement.currency} ${newSettlement.amount.toFixed(2)} with ${counterpartyName}`
            : `${counterpartyName} paid you ${newSettlement.currency} ${newSettlement.amount.toFixed(2)}`,
      created_at: new Date().toISOString(),
      actor: { id: "guest-user", name: "You" },
    });

    await saveGuestData(data);
    return newSettlement;
  },

  confirmSettlement: async (settlementId: string) => {
    const data = await loadGuestData();
    const st = data.settlements.find((s) => s.id === settlementId);
    if (!st) throw new Error("Settlement not found");
    if ((st.status ?? "confirmed") !== "pending") {
      return st;
    }
    st.status = "confirmed";
    data.activities.unshift({
      id: "act-" + Date.now(),
      group_id: st.group_id ?? undefined,
      settlement_id: st.id,
      actor_id: "guest-user",
      affected_user_ids: [st.payer_id, st.receiver_id],
      action: "SETTLEMENT_CONFIRMED",
      summary: `Confirmed settlement ${st.currency} ${st.amount.toFixed(2)} with ${st.receiver.name}`,
      created_at: new Date().toISOString(),
      actor: { id: "guest-user", name: "You" },
    });
    await saveGuestData(data);
    return st;
  },

  getSettlements: async (groupId?: string) => {
    const data = await loadGuestData();
    if (groupId) return data.settlements.filter((s) => s.group_id === groupId);
    return data.settlements;
  },

  getActivities: async (groupId?: string) => {
    const data = await loadGuestData();
    if (groupId) return data.activities.filter((a) => a.group_id === groupId);
    return data.activities;
  },

  getSimplifiedDebts: async (groupId: string) => {
    const data = await loadGuestData();
    const group = data.groups.find((g) => g.id === groupId);
    if (!group) return [];

    const exps = data.expenses.filter((e) => e.group_id === groupId && !e.is_deleted);
    const sets = data.settlements.filter((s) => s.group_id === groupId);
    const transfers = simplifyLocalDebts(exps, sets, group.currency);

    // Map user names properly
    for (const t of transfers) {
      const fromMem = group.members.find((m) => m.user_id === t.from_user.id);
      const toMem = group.members.find((m) => m.user_id === t.to_user.id);
      if (fromMem) t.from_user.name = fromMem.user.name;
      if (toMem) t.to_user.name = toMem.user.name;
    }
    return transfers;
  },

  exportData: async () => {
    return await loadGuestData();
  },

  getGuestUsage: async (): Promise<GuestUsageSnapshot> => {
    const data = await loadGuestData();
    return computeGuestUsage(data.expenses, data.settlements, data.groups);
  },

  listExpenseComments: async (expenseId: string) => {
    const data = await loadGuestData();
    return data.comments
      .filter((c) => c.expense_id === expenseId)
      .map((c) => ({
        id: c.id,
        body: c.body,
        created_at: c.created_at,
        author: { name: c.author_name },
      }));
  },

  addExpenseComment: async (expenseId: string, body: string) => {
    const trimmed = body.trim();
    if (!trimmed) throw new Error("Comment cannot be empty");
    const data = await loadGuestData();
    const expense = data.expenses.find((e) => e.id === expenseId && !e.is_deleted);
    if (!expense) throw new Error("Expense not found");
    const now = new Date().toISOString();
    data.comments.push({
      id: `local-comment-${Date.now()}`,
      expense_id: expenseId,
      author_id: "guest-user",
      author_name: "You (Guest)",
      body: trimmed,
      created_at: now,
    });
    await saveGuestData(data);
    return { ok: true };
  },

  attachExpenseReceipt: async (expenseId: string, dataUrl: string) => {
    const data = await loadGuestData();
    const expense = data.expenses.find((e) => e.id === expenseId && !e.is_deleted);
    if (!expense) throw new Error("Expense not found");
    expense.receipt_data_url = dataUrl;
    expense.updated_at = new Date().toISOString();
    await saveGuestData(data);
    return { ok: true };
  },

  importData: async (payload: any) => {
    await saveGuestData({
      groups: payload.groups || [],
      expenses: payload.expenses || [],
      settlements: payload.settlements || [],
      activities: payload.activities || [],
      comments: payload.comments || [],
    });
    return { message: "Local data imported successfully" };
  },
};
}
