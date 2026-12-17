export interface OfflineMutation {
  client_operation_id: string;
  entity_type: 'expense' | 'settlement';
  operation: 'CREATE' | 'UPDATE' | 'DELETE';
  entity_id: string;
  lamport_ts: number;
  timestamp: string;
  payload: any;
  retry_count: number;
}

const STORAGE_KEY = 'fairshare_offline_mutations';

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'crdt-' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

export const offlineSync = {
  getQueue(): OfflineMutation[] {
    if (typeof window === 'undefined') return [];
    try {
      const val = localStorage.getItem(STORAGE_KEY);
      return val ? JSON.parse(val) : [];
    } catch {
      return [];
    }
  },

  setQueue(queue: OfflineMutation[]) {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
      window.dispatchEvent(new CustomEvent('fairshare-offline-queue-changed', { detail: { count: queue.length } }));
    } catch {
      // ignore
    }
  },

  enqueue(mutation: Omit<OfflineMutation, 'client_operation_id' | 'lamport_ts' | 'timestamp' | 'retry_count'>) {
    const queue = this.getQueue();
    const item: OfflineMutation = {
      ...mutation,
      client_operation_id: generateUuid(),
      lamport_ts: Date.now(),
      timestamp: new Date().toISOString(),
      retry_count: 0,
    };
    queue.push(item);
    this.setQueue(queue);
    return item;
  },

  clearQueue() {
    this.setQueue([]);
  },

  async flush(apiSyncMethod: (batch: { mutations: any[] }) => Promise<any>): Promise<{ synced: number; remaining: number }> {
    const queue = this.getQueue();
    if (queue.length === 0) return { synced: 0, remaining: 0 };

    try {
      const resp = await apiSyncMethod({ mutations: queue });
      const results = resp?.results || [];
      const successfulIds = new Set(
        results
          .filter((r: any) => r.status === 'APPLIED' || r.status === 'ALREADY_APPLIED' || r.status === 'CONFLICT_OVERRIDDEN')
          .map((r: any) => r.client_operation_id)
      );

      const remaining = queue.filter(item => !successfulIds.has(item.client_operation_id));
      this.setQueue(remaining);
      return { synced: successfulIds.size, remaining: remaining.length };
    } catch (err) {
      console.warn('Failed to flush offline queue:', err);
      return { synced: 0, remaining: queue.length };
    }
  },

  initAutoSync(apiSyncMethod: (batch: { mutations: any[] }) => Promise<any>) {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', () => {
      this.flush(apiSyncMethod);
    });
  },
};
