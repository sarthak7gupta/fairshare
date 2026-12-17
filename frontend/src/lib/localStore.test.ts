import { beforeEach, describe, expect, it } from "vitest";
import type { LocalExpense, LocalSettlement } from "./localStore";
import { localStore, simplifyLocalDebts } from "./localStore";

describe("simplifyLocalDebts", () => {
  it("produces one transfer when one member owes the payer", () => {
    const expenses: LocalExpense[] = [
      {
        id: "e1",
        group_id: "g1",
        payer_id: "guest-user",
        description: "Dinner",
        amount: 100,
        currency: "INR",
        split_type: "EQUAL",
        date: new Date().toISOString(),
        is_deleted: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        payer: { id: "guest-user", name: "You" },
        splits: [
          { id: "s1", user_id: "guest-user", amount: 50, user: { id: "guest-user", name: "You" } },
          { id: "s2", user_id: "friend", amount: 50, user: { id: "friend", name: "Friend" } },
        ],
      },
    ];
    const transfers = simplifyLocalDebts(expenses, [], "INR");
    expect(transfers).toHaveLength(1);
    expect(transfers[0].from_user.id).toBe("friend");
    expect(transfers[0].to_user.id).toBe("guest-user");
    expect(transfers[0].amount).toBe(50);
  });

  it("reduces debt after a settlement", () => {
    const expenses: LocalExpense[] = [
      {
        id: "e1",
        group_id: "g1",
        payer_id: "guest-user",
        description: "Dinner",
        amount: 100,
        currency: "INR",
        split_type: "EQUAL",
        date: new Date().toISOString(),
        is_deleted: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        payer: { id: "guest-user", name: "You" },
        splits: [
          { id: "s1", user_id: "guest-user", amount: 50, user: { id: "guest-user", name: "You" } },
          { id: "s2", user_id: "friend", amount: 50, user: { id: "friend", name: "Friend" } },
        ],
      },
    ];
    const settlements: LocalSettlement[] = [
      {
        id: "st1",
        group_id: "g1",
        payer_id: "friend",
        receiver_id: "guest-user",
        amount: 30,
        currency: "INR",
        date: new Date().toISOString(),
        created_at: new Date().toISOString(),
        payer: { id: "friend", name: "Friend" },
        receiver: { id: "guest-user", name: "You" },
      },
    ];
    const transfers = simplifyLocalDebts(expenses, settlements, "INR");
    expect(transfers).toHaveLength(1);
    expect(transfers[0].amount).toBe(20);
  });

  it("ignores pending settlements in simplified debts", () => {
    const expenses: LocalExpense[] = [
      {
        id: "e1",
        group_id: "g1",
        payer_id: "guest-user",
        description: "Dinner",
        amount: 100,
        currency: "INR",
        split_type: "EQUAL",
        date: new Date().toISOString(),
        is_deleted: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        payer: { id: "guest-user", name: "You" },
        splits: [
          { id: "s1", user_id: "guest-user", amount: 50, user: { id: "guest-user", name: "You" } },
          { id: "s2", user_id: "friend", amount: 50, user: { id: "friend", name: "Friend" } },
        ],
      },
    ];
    const pending: LocalSettlement = {
      id: "st-pending",
      group_id: "g1",
      payer_id: "friend",
      receiver_id: "guest-user",
      amount: 50,
      currency: "INR",
      status: "pending",
      date: new Date().toISOString(),
      created_at: new Date().toISOString(),
      payer: { id: "friend", name: "Friend" },
      receiver: { id: "guest-user", name: "You" },
    };
    expect(simplifyLocalDebts(expenses, [pending], "INR")[0].amount).toBe(50);
  });

  it("stores pending status and confirm on guest settlement", async () => {
    const group = await localStore.createGroup("Pending Group");
    await localStore.addMember(group.id, "Alex");
    const members = (await localStore.getGroup(group.id))!.members;
    const alex = members.find((m) => m.user.name === "Alex")!;

    const st = await localStore.createSettlement({
      group_id: group.id,
      receiver_id: alex.user_id,
      amount: 25,
      currency: "INR",
      status: "pending",
    });
    expect(st.status).toBe("pending");

    await localStore.confirmSettlement(st.id);
    const listed = await localStore.getSettlements(group.id);
    expect(listed.find((s) => s.id === st.id)?.status).toBe("confirmed");
  });

  it("records payment received from another member in guest mode", async () => {
    const group = await localStore.createGroup("Received Group");
    await localStore.addMember(group.id, "Alex");
    const members = (await localStore.getGroup(group.id))!.members;
    const alex = members.find((m) => m.user.name === "Alex")!;

    await localStore.createExpense({
      group_id: group.id,
      payer_id: alex.user_id,
      description: "Groceries",
      amount: 100,
      currency: "INR",
      participant_ids: ["guest-user", alex.user_id],
    });

    await localStore.createSettlement({
      group_id: group.id,
      payer_id: alex.user_id,
      receiver_id: "guest-user",
      amount: 50,
      currency: "INR",
    });

    const after = await localStore.getSimplifiedDebts(group.id);
    expect(after.length).toBe(0);
  });
});

describe("localStore guest engine", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("creates a group with INR default and normalizes descriptions", async () => {
    const group = await localStore.createGroup("Test Group");
    expect(group.currency).toBe("INR");

    await localStore.addMember(group.id, "Alex");
    const members = (await localStore.getGroup(group.id))!.members;
    const alex = members.find((m) => m.user.name === "Alex")!;

    const exp = await localStore.createExpense({
      group_id: group.id,
      payer_id: "guest-user",
      description: "undefinedTeam dinner",
      amount: 90,
      currency: "USD",
      participant_ids: ["guest-user", alex.user_id],
    });

    expect(exp.description).toBe("Team dinner");
    expect(exp.category).toBe("other");
    const activities = await localStore.getActivities(group.id);
    expect(activities[0].summary).toContain("'Team dinner'");
    expect(activities[0].summary).not.toContain("undefinedTeam");
  });

  it("updates an expense in guest storage", async () => {
    const group = await localStore.createGroup("Edit Group");
    await localStore.addMember(group.id, "Bob");
    const members = (await localStore.getGroup(group.id))!.members;
    const bob = members.find((m) => m.user.name === "Bob")!;

    const exp = await localStore.createExpense({
      group_id: group.id,
      payer_id: "guest-user",
      description: "Coffee",
      amount: 100,
      currency: "INR",
      participant_ids: ["guest-user", bob.user_id],
    });

    const updated = await localStore.updateExpense(exp.id, {
      group_id: group.id,
      payer_id: "guest-user",
      description: "Coffee + snacks",
      amount: 150,
      currency: "INR",
      split_type: "EQUAL",
      participant_ids: ["guest-user", bob.user_id],
    });

    expect(updated.description).toBe("Coffee + snacks");
    expect(updated.amount).toBe(150);
    const activities = await localStore.getActivities(group.id);
    expect(activities.some((a) => a.action === "EXPENSE_UPDATED")).toBe(true);
  });
});
