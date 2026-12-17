import { describe, it, expect, beforeEach, vi } from "vitest";
import { offlineSync } from "./offlineSync";

describe("offlineSync queue", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("enqueues mutations and reads back", () => {
    expect(offlineSync.getQueue()).toHaveLength(0);

    const mut = offlineSync.enqueue({
      entity_type: "expense",
      operation: "CREATE",
      entity_id: "e123",
      payload: { amount: 500, description: "Lunch" },
    });

    expect(mut.client_operation_id).toBeDefined();
    expect(mut.timestamp).toBeDefined();

    const queue = offlineSync.getQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0].entity_id).toBe("e123");
  });

  it("flushes mutations successfully", async () => {
    const mut = offlineSync.enqueue({
      entity_type: "expense",
      operation: "CREATE",
      entity_id: "e456",
      payload: { amount: 200 },
    });

    const mockApiSync = vi.fn().mockResolvedValue({
      results: [
        {
          client_operation_id: mut.client_operation_id,
          entity_id: "e456",
          status: "APPLIED",
        },
      ],
    });

    const res = await offlineSync.flush(mockApiSync);
    expect(res.synced).toBe(1);
    expect(res.remaining).toBe(0);
    expect(offlineSync.getQueue()).toHaveLength(0);
  });
});
