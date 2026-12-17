import { describe, expect, it } from "vitest";
import {
  ACCOUNT_FAIR_USE_LIMITS,
  GUEST_STORAGE_LIMITS,
  assertAccountGroupLimit,
  assertGuestGroupLimit,
  assertGuestTransactionLimit,
  computeGuestUsage,
  countGuestTransactionsInScope,
  transactionsInGroup,
} from "./guestLimits";

describe("guestLimits", () => {
  it("counts expenses and settlements in a group scope", () => {
    const n = countGuestTransactionsInScope(
      [
        { group_id: "g1", is_deleted: false },
        { group_id: "g1", is_deleted: true },
        { group_id: "g2", is_deleted: false },
      ],
      [{ group_id: "g1" }],
      "g1",
    );
    expect(n).toBe(2);
  });

  it("throws at group cap", () => {
    expect(() => assertGuestGroupLimit(GUEST_STORAGE_LIMITS.maxGroups)).toThrow(/10 groups/);
  });

  it("throws at transaction cap", () => {
    expect(() => assertGuestTransactionLimit(GUEST_STORAGE_LIMITS.maxTransactionsPerGroup)).toThrow(
      /100 expenses/,
    );
  });

  it("computes peak per group", () => {
    const usage = computeGuestUsage(
      [
        { group_id: "g1", is_deleted: false },
        { group_id: "g1", is_deleted: false },
        { group_id: "g2", is_deleted: false },
      ],
      [{ group_id: "g1" }],
      [{ id: "g1" }, { id: "g2" }],
    );
    expect(usage.groupCount).toBe(2);
    expect(usage.peakTransactionsPerGroup).toBe(3);
    expect(transactionsInGroup(usage, "g2")).toBe(1);
  });

  it("throws at account group cap", () => {
    expect(() => assertAccountGroupLimit(ACCOUNT_FAIR_USE_LIMITS.maxGroups)).toThrow(/200 groups/);
  });
});
