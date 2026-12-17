import React from "react";

export type ActivitySummaryKind = "plain" | "self" | "friend" | "group" | "amount";

const KIND_PRIORITY: Record<ActivitySummaryKind, number> = {
  plain: 0,
  friend: 1,
  self: 2,
  group: 3,
  amount: 4,
};

const KIND_CLASS: Record<ActivitySummaryKind, string> = {
  plain: "text-[var(--md-ink)]",
  self: "font-semibold text-[#4169E1] dark:text-[#5b7fff]",
  friend: "font-semibold text-fuchsia-600 dark:text-fuchsia-400",
  group: "font-semibold text-purple-600 dark:text-purple-400",
  amount: "font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400",
};

const AMOUNT_RE = /\b(INR|USD|EUR|GBP|CAD|JPY)\s+\d+\.\d{2}\b/g;
const GROUP_QUOTE_RE = /group '([^']+)'/g;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function markRange(
  kinds: (ActivitySummaryKind | null)[],
  start: number,
  end: number,
  kind: ActivitySummaryKind
) {
  const lo = Math.max(0, start);
  const hi = Math.min(kinds.length, end);
  for (let i = lo; i < hi; i++) {
    const current = kinds[i];
    if (current === null || KIND_PRIORITY[kind] > KIND_PRIORITY[current]) {
      kinds[i] = kind;
    }
  }
}

function markNameMatches(
  summary: string,
  kinds: (ActivitySummaryKind | null)[],
  name: string,
  kind: "self" | "friend" | "group"
) {
  const trimmed = name.trim();
  if (trimmed.length < 2) return;
  const re = new RegExp(escapeRegExp(trimmed), "gi");
  let match: RegExpExecArray | null;
  while ((match = re.exec(summary)) !== null) {
    markRange(kinds, match.index, match.index + match[0].length, kind);
  }
}

function personalizeActivitySummary(summary: string, currentUserName?: string | null): string {
  const name = currentUserName?.trim();
  if (!name) return summary;
  return summary.replace(new RegExp(escapeRegExp(name), "g"), "You");
}

export function renderActivitySummary(
  summary: string,
  options: {
    currentUserName?: string | null;
    friendNames?: string[];
    groupNames?: string[];
  }
): React.ReactNode {
  if (!summary) return null;

  const displaySummary = personalizeActivitySummary(summary, options.currentUserName);
  const kinds: (ActivitySummaryKind | null)[] = Array(displaySummary.length).fill(null);

  let match: RegExpExecArray | null;
  AMOUNT_RE.lastIndex = 0;
  while ((match = AMOUNT_RE.exec(displaySummary)) !== null) {
    markRange(kinds, match.index, match.index + match[0].length, "amount");
  }

  GROUP_QUOTE_RE.lastIndex = 0;
  while ((match = GROUP_QUOTE_RE.exec(displaySummary)) !== null) {
    const quoteStart = match.index + "group ".length;
    markRange(kinds, quoteStart, match.index + match[0].length, "group");
  }

  const markFriendPhrase = (re: RegExp, groupIndex: number) => {
    re.lastIndex = 0;
    while ((match = re.exec(displaySummary)) !== null) {
      const name = match[groupIndex]?.trim();
      if (name && name !== "You") markNameMatches(displaySummary, kinds, name, "friend");
    }
  };

  markFriendPhrase(/paid (.+?) (INR|USD|EUR|GBP|CAD|JPY) /g, 1);
  markFriendPhrase(/paid by (.+?)$/gm, 1);
  markFriendPhrase(/added (.+?) to the group/g, 1);
  markFriendPhrase(/non-registered member '([^']+)'/g, 1);
  markFriendPhrase(/changed payer from (.+?) to /g, 1);
  markFriendPhrase(/changed payer from .+? to (.+?)$/g, 1);

  const friendNames = new Set(options.friendNames ?? []);
  if (options.currentUserName) friendNames.delete(options.currentUserName);
  friendNames.delete("You");

  markNameMatches(displaySummary, kinds, "You", "self");

  const friendList = [...friendNames].sort((a, b) => b.length - a.length);
  for (const name of friendList) {
    markNameMatches(displaySummary, kinds, name, "friend");
  }

  const groupNames = new Set(options.groupNames ?? []);
  GROUP_QUOTE_RE.lastIndex = 0;
  while ((match = GROUP_QUOTE_RE.exec(displaySummary)) !== null) {
    const gname = match[1]?.trim();
    if (gname) groupNames.add(gname);
  }
  const groupList = [...groupNames].sort((a, b) => b.length - a.length);
  for (const name of groupList) {
    markNameMatches(displaySummary, kinds, name, "group");
  }

  const parts: React.ReactNode[] = [];
  let i = 0;
  while (i < displaySummary.length) {
    const kind = kinds[i] ?? "plain";
    let j = i + 1;
    while (j < displaySummary.length && (kinds[j] ?? "plain") === kind) j++;
    const text = displaySummary.slice(i, j);
    parts.push(
      <span key={`${i}-${kind}`} className={KIND_CLASS[kind]}>
        {text}
      </span>
    );
    i = j;
  }

  return parts;
}

export function collectGroupNamesFromActivities(
  activities: Array<{ summary?: string | null }>
): string[] {
  const names = new Set<string>();
  for (const act of activities) {
    const summary = act.summary ?? "";
    GROUP_QUOTE_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = GROUP_QUOTE_RE.exec(summary)) !== null) {
      const g = match[1]?.trim();
      if (g) names.add(g);
    }
  }
  return [...names];
}

export function collectFriendNamesFromActivities(
  activities: Array<{ actor?: { name?: string } | null }>,
  currentUserName?: string | null
): string[] {
  const names = new Set<string>();
  for (const act of activities) {
    const n = act.actor?.name?.trim();
    if (n) names.add(n);
  }
  if (currentUserName) names.delete(currentUserName);
  names.delete("You");
  return [...names];
}
