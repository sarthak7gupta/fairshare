"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, History, Coins } from "lucide-react";
import { api } from "@/lib/api";
import { ActivityFeed } from "@/components/ActivityFeed";

export default function GroupActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const groupId = resolvedParams.id;

  const [group, setGroup] = useState<any>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [grp, acts] = await Promise.all([
          api.getGroup(groupId),
          api.getGroupActivities(groupId),
        ]);
        setGroup(grp);
        setActivities(acts);
      } catch (err) {
        console.error("Error loading group activities:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [groupId]);

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-slate-400">
        <Coins className="w-8 h-8 animate-spin text-emerald-600 mb-3" />
        <p className="text-sm">Loading activity audit log...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto animate-fade-in">
      <div className="flex items-center gap-3">
        <Link
          href={`/groups/${groupId}`}
          className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Audit Trail
            </h1>
            <p className="text-xs text-slate-500">
              Immutable log of all changes in {group?.name}
            </p>
          </div>
          {!loading && (
            <button
              type="button"
              className="md-btn-secondary text-xs py-2"
              onClick={async () => {
                try {
                  const blob = await api.exportGroupAuditCsv(groupId);
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `fairshare-audit-${groupId}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                } catch {
                  alert("Export failed");
                }
              }}
            >
              Export CSV
            </button>
          )}
        </div>
      </div>

      <ActivityFeed
        activities={activities}
        extraFriendNames={group?.members?.map((m: { user: { name: string } }) => m.user.name) ?? []}
        extraGroupNames={group?.name ? [group.name] : []}
      />
    </div>
  );
}
