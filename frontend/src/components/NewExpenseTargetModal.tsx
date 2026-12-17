"use client";

import React from "react";
import { User, Users, X } from "lucide-react";

export type ExpenseTarget =
  | { kind: "friend"; friendId: string; friendName: string }
  | {
      kind: "group";
      groupId: string;
      groupName: string;
      currency: string;
      memberCount: number;
    };

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (target: ExpenseTarget) => void;
  friends: Array<{ id: string; name: string }>;
  groups: Array<{
    id: string;
    name: string;
    currency?: string;
    members?: unknown[];
  }>;
  showFriends: boolean;
}

export function NewExpenseTargetModal({
  isOpen,
  onClose,
  onSelect,
  friends,
  groups,
  showFriends,
}: Props) {
  if (!isOpen) return null;

  const hasFriends = showFriends && friends.length > 0;
  const hasGroups = groups.length > 0;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50">
      <div className="md-card-raised w-full max-w-md p-6 relative max-h-[85vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-[var(--md-muted)] hover:text-[var(--md-ink)]"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-xl md-display mb-1">New expense</h3>
        <p className="text-xs text-[var(--md-muted)] mb-5">Choose a friend (1-on-1) or a group.</p>

        {!hasFriends && !hasGroups && (
          <p className="text-sm text-[var(--md-muted)]">
            Create a group or add friends before logging an expense.
          </p>
        )}

        {hasFriends && (
          <div className="space-y-2 mb-6">
            <p className="text-xs font-black uppercase tracking-wider text-[var(--md-muted)] flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              With a friend
            </p>
            <ul className="space-y-1.5">
              {friends.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    className="w-full text-left md-card p-3 hover:border-[var(--md-border-strong)] transition-colors text-sm"
                    onClick={() =>
                      onSelect({ kind: "friend", friendId: f.id, friendName: f.name })
                    }
                  >
                    <span className="font-semibold">{f.name}</span>
                    <span className="block text-xs text-[var(--md-muted)] mt-0.5">
                      Just you and {f.name} — not in a group
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hasGroups && (
          <div className="space-y-2">
            <p className="text-xs font-black uppercase tracking-wider text-[var(--md-muted)] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              In a group
            </p>
            <ul className="space-y-1.5">
              {groups.map((g) => {
                const count = g.members?.length ?? 0;
                return (
                  <li key={g.id}>
                    <button
                      type="button"
                      className="w-full text-left md-card p-3 hover:border-[var(--md-border-strong)] transition-colors text-sm"
                      onClick={() =>
                        onSelect({
                          kind: "group",
                          groupId: g.id,
                          groupName: g.name,
                          currency: g.currency || "INR",
                          memberCount: count,
                        })
                      }
                    >
                      <span className="font-semibold">
                        All of <span className="text-purple-600 dark:text-purple-400">{g.name}</span>
                      </span>
                      <span className="block text-xs text-[var(--md-muted)] mt-0.5">
                        {count} {count === 1 ? "member" : "members"}
                        {g.currency ? ` · ${g.currency}` : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <button type="button" onClick={onClose} className="md-btn-secondary w-full mt-5 text-xs">
          Cancel
        </button>
      </div>
    </div>
  );
}
