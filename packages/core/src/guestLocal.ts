import { DEFAULT_CURRENCY } from "./currency";

export const GUEST_STORAGE_KEY = "fairshare_guest_data_v1";

export interface LocalGroup {
  id: string;
  name: string;
  currency: string;
  created_by_id: string;
  created_at: string;
  members: Array<{
    user_id: string;
    odd_cents_count: number;
    joined_at: string;
    user: { id: string; name: string; is_ghost: boolean; upi_id?: string };
  }>;
}

export interface LocalExpense {
  id: string;
  group_id: string | null;
  payer_id: string;
  description: string;
  amount: number;
  currency: string;
  split_type: string;
  split_data?: unknown;
  date: string;
  notes?: string;
  category?: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  payer: { id: string; name: string };
  payer_type?: string;
  payer_data?: unknown;
  payers?: Array<{
    id: string;
    user_id: string;
    amount: number;
    user: { id: string; name: string };
  }>;
  receipt_data_url?: string;
  splits: Array<{
    id: string;
    user_id: string;
    amount: number;
    user: { id: string; name: string };
  }>;
}

export interface LocalSettlement {
  id: string;
  group_id: string | null;
  payer_id: string;
  receiver_id: string;
  amount: number;
  currency: string;
  date: string;
  notes?: string;
  status?: string;
  record_type?: "pay" | "received";
  created_at: string;
  payer: { id: string; name: string };
  receiver: { id: string; name: string };
}

export interface LocalActivity {
  id: string;
  group_id?: string;
  expense_id?: string;
  settlement_id?: string;
  actor_id: string;
  affected_user_ids: string[];
  action: string;
  previous_state?: unknown;
  new_state?: unknown;
  summary: string;
  created_at: string;
  actor: { id: string; name: string };
}

export interface GuestData {
  groups: LocalGroup[];
  expenses: LocalExpense[];
  settlements: LocalSettlement[];
  activities: LocalActivity[];
  comments: LocalExpenseComment[];
}

export interface LocalExpenseComment {
  id: string;
  expense_id: string;
  author_id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export function createInitialGuestData(now = new Date()): GuestData {
  const iso = now.toISOString();
  return {
    groups: [
      {
        id: "local-group-1",
        name: "Roommates (Local)",
        currency: DEFAULT_CURRENCY,
        created_by_id: "guest-user",
        created_at: iso,
        members: [
          {
            user_id: "guest-user",
            odd_cents_count: 0,
            joined_at: iso,
            user: { id: "guest-user", name: "You (Guest)", is_ghost: false },
          },
          {
            user_id: "local-roommate-1",
            odd_cents_count: 0,
            joined_at: iso,
            user: { id: "local-roommate-1", name: "Alex", is_ghost: true },
          },
          {
            user_id: "local-roommate-2",
            odd_cents_count: 0,
            joined_at: iso,
            user: { id: "local-roommate-2", name: "Sam", is_ghost: true },
          },
        ],
      },
    ],
    expenses: [],
    settlements: [],
    activities: [],
    comments: [],
  };
}
