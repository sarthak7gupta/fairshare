"use client";

import React, { useMemo, useState } from "react";
import { History, PlusCircle, Edit3, Trash2, ArrowRightLeft, UserPlus, ChevronDown, ChevronUp, Search } from "lucide-react";
import { matchesActivitySearch } from "@fairshare/core";
import { getCurrentUserStored } from "@/lib/api";
import {
  collectFriendNamesFromActivities,
  collectGroupNamesFromActivities,
  renderActivitySummary,
} from "@/lib/activitySummaryRender";
import { formatDateTime, isTodayInUserTz } from "@/lib/formatDateTime";

interface ActivityLog {
  id: string;
  action: string;
  summary: string;
  created_at: string;
  actor?: { name: string };
  previous_state?: Record<string, any>;
  new_state?: Record<string, any>;
}

interface Props {
  activities: ActivityLog[];
  extraFriendNames?: string[];
  extraGroupNames?: string[];
}

const ACTION_ICONS: Record<string, React.ReactNode> = {
  EXPENSE_CREATED: <PlusCircle className="w-4 h-4 text-emerald-500" />,
  EXPENSE_UPDATED: <Edit3 className="w-4 h-4 text-amber-500" />,
  EXPENSE_DELETED: <Trash2 className="w-4 h-4 text-rose-500" />,
  SETTLEMENT_RECORDED: <ArrowRightLeft className="w-4 h-4 text-blue-500" />,
  MEMBER_JOINED: <UserPlus className="w-4 h-4 text-indigo-500" />,
  GHOST_CREATED: <UserPlus className="w-4 h-4 text-purple-500" />,
  GHOST_CLAIMED: <UserPlus className="w-4 h-4 text-teal-500" />,
};

export const ActivityFeed: React.FC<Props> = ({
  activities,
  extraFriendNames = [],
  extraGroupNames = [],
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const currentUser = getCurrentUserStored();

  const friendNames = useMemo(() => {
    const fromFeed = collectFriendNamesFromActivities(activities, currentUser?.name);
    const merged = new Set([...fromFeed, ...extraFriendNames.filter(Boolean)]);
    if (currentUser?.name) merged.delete(currentUser.name);
    merged.delete("You");
    return [...merged];
  }, [activities, currentUser?.name, extraFriendNames]);

  const groupNames = useMemo(() => {
    const fromFeed = collectGroupNamesFromActivities(activities);
    return [...new Set([...fromFeed, ...extraGroupNames.filter(Boolean)])];
  }, [activities, extraGroupNames]);

  const visibleActivities = useMemo(
    () => activities.filter((act) => matchesActivitySearch(act, search)),
    [activities, search],
  );

  if (!activities || activities.length === 0) {
    return (
      <div className="md-card p-8 text-center text-[var(--md-muted)]">
        <History className="w-8 h-8 mx-auto mb-2 text-[var(--md-green)]" />
        <p className="text-sm font-medium text-[var(--md-ink)]">No activity recorded yet</p>
        <p className="text-xs mt-1">Expenses and settlements will appear here</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <label className="relative flex items-center max-w-xs">
        <Search className="w-3.5 h-3.5 absolute left-2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search (chai, rapido…)"
          className="pl-7 pr-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 w-full"
        />
      </label>
      {visibleActivities.length === 0 ? (
        <div className="md-card p-6 text-center text-sm text-slate-500">
          No activity matches “{search}”.
        </div>
      ) : null}
      {visibleActivities.map((act) => {
        const icon = ACTION_ICONS[act.action] || <History className="w-4 h-4 text-slate-400" />;
        const hasDiff = act.previous_state && act.new_state;
        const isExpanded = expandedId === act.id;
        const formattedDate = isTodayInUserTz(act.created_at)
          ? `Today, ${formatDateTime(act.created_at).split(", ").slice(1).join(", ")}`
          : formatDateTime(act.created_at);

        return (
          <div
            key={act.id}
            className="md-card p-4 hover:border-[var(--md-border-strong)] transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded-lg mt-0.5">
                  {icon}
                </div>
                <div>
                  <p className="text-sm font-medium leading-relaxed">
                    {renderActivitySummary(act.summary, {
                      currentUserName: currentUser?.name,
                      friendNames,
                      groupNames,
                    })}
                  </p>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">{formattedDate}</p>
                </div>
              </div>

              {hasDiff && (
                <button
                  onClick={() => setExpandedId(isExpanded ? null : act.id)}
                  className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1 font-medium pt-1"
                >
                  {isExpanded ? "Hide Diff" : "View Diff"}
                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            {isExpanded && hasDiff && (
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
                <div className="bg-rose-50/50 dark:bg-rose-950/20 p-2.5 rounded-lg border border-rose-100 dark:border-rose-900/30">
                  <span className="font-semibold text-rose-700 dark:text-rose-400 block mb-1">
                    Previous State
                  </span>
                  <pre className="font-mono text-[11px] text-slate-700 dark:text-slate-300 overflow-x-auto whitespace-pre-wrap">
                    {JSON.stringify(act.previous_state, null, 2)}
                  </pre>
                </div>

                <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-2.5 rounded-lg border border-emerald-100 dark:border-emerald-900/30">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400 block mb-1">
                    New State
                  </span>
                  <pre className="font-mono text-[11px] text-slate-700 dark:text-slate-300 overflow-x-auto whitespace-pre-wrap">
                    {JSON.stringify(act.new_state, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
