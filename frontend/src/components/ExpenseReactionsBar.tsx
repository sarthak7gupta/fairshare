"use client";

import { useState } from "react";
import { SmilePlus } from "lucide-react";
import { api } from "@/lib/api";

const COMMON_EMOJIS = ["👍", "❤️", "😂", "👀", "🎉"];

interface Reaction {
  id: string;
  emoji: string;
  user_id: string;
  user_name?: string | null;
}

interface Props {
  expenseId: string;
  initialReactions?: Reaction[];
  currentUserId?: string;
}

export function ExpenseReactionsBar({
  expenseId,
  initialReactions = [],
  currentUserId,
}: Props) {
  const [reactions, setReactions] = useState<Reaction[]>(initialReactions);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Group reactions by emoji
  const grouped = reactions.reduce((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const userReactions = new Set(
    reactions.filter((r) => r.user_id === currentUserId).map((r) => r.emoji)
  );

  const handleToggle = async (emoji: string) => {
    // Optimistic update
    const hasReacted = userReactions.has(emoji);
    let next: Reaction[];
    if (hasReacted) {
      next = reactions.filter(
        (r) => !(r.user_id === currentUserId && r.emoji === emoji)
      );
    } else {
      next = [
        ...reactions,
        {
          id: `opt-${Date.now()}`,
          emoji,
          user_id: currentUserId || "me",
          user_name: "You",
        },
      ];
    }
    setReactions(next);
    setPickerOpen(false);

    try {
      await api.toggleExpenseReaction(expenseId, emoji);
    } catch (err) {
      console.warn("Failed to toggle reaction:", err);
      // rollback
      setReactions(reactions);
    }
  };

  return (
    <div className="flex items-center gap-1.5 flex-wrap pt-1">
      {Object.entries(grouped).map(([emoji, count]) => {
        const active = userReactions.has(emoji);
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => handleToggle(emoji)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border transition-colors ${
              active
                ? "bg-[var(--md-primary)]/15 border-[var(--md-primary)] text-[var(--md-primary)] font-bold"
                : "border-[var(--md-border)] bg-[var(--md-surface)] hover:bg-[var(--md-surface-subtle)] text-slate-700 dark:text-slate-300"
            }`}
          >
            <span>{emoji}</span>
            <span className="text-[11px] font-mono">{count}</span>
          </button>
        );
      })}

      <div className="relative">
        <button
          type="button"
          onClick={() => setPickerOpen(!pickerOpen)}
          className="p-1 rounded-full text-[var(--md-muted)] hover:text-slate-800 dark:hover:text-white hover:bg-[var(--md-surface-subtle)] transition-colors"
          title="React to expense"
        >
          <SmilePlus className="w-3.5 h-3.5" />
        </button>

        {pickerOpen && (
          <div className="absolute left-0 bottom-full mb-1 z-20 flex items-center gap-1 p-1.5 rounded-xl border border-[var(--md-border)] bg-[var(--md-surface)] shadow-lg animate-in fade-in zoom-in-95">
            {COMMON_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleToggle(emoji)}
                className="w-7 h-7 flex items-center justify-center text-sm hover:scale-125 transition-transform"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
