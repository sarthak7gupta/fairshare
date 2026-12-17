// Local in-browser storage engine for Guest Mode (No Cloud Sync)

import {
  createGuestLocalStore,
  createInitialGuestData,
  GUEST_STORAGE_KEY,
  type GuestData,
  type LocalActivity,
  type LocalExpense,
  type LocalGroup,
  type LocalSettlement,
  simplifyLocalDebts,
} from "@fairshare/core";

export type { LocalGroup, LocalExpense, LocalSettlement, LocalActivity };
export { simplifyLocalDebts };

const STORAGE_KEY = GUEST_STORAGE_KEY;

function loadGuestDataSync(): GuestData {
  if (typeof window === "undefined") {
    return { groups: [], expenses: [], settlements: [], activities: [], comments: [] };
  }
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial = createInitialGuestData();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    const parsed = JSON.parse(raw) as GuestData;
    if (!parsed.comments) parsed.comments = [];
    return parsed;
  } catch {
    return { groups: [], expenses: [], settlements: [], activities: [], comments: [] };
  }
}

function saveGuestDataSync(data: GuestData) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
}

export const localStore = createGuestLocalStore({
  load: async () => loadGuestDataSync(),
  save: async (data) => saveGuestDataSync(data),
});
