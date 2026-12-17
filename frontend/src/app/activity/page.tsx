"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Coins } from "lucide-react";
import { api } from "@/lib/api";
import { ActivityFeed } from "@/components/ActivityFeed";

export default function GlobalActivityPage() {
  const [activities, setActivities] = useState<any[]>([]);
  const [friendNames, setFriendNames] = useState<string[]>([]);
  const [groupNames, setGroupNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadActivities() {
      try {
        setLoading(true);
        const [acts, userList, grpList] = await Promise.all([
          api.getGlobalActivities(),
          api.getUsers().catch(() => [] as { name: string }[]),
          api.getGroups().catch(() => [] as { name: string }[]),
        ]);
        setActivities(acts);
        setFriendNames(userList.map((u) => u.name));
        setGroupNames(grpList.map((g) => g.name));
      } catch (err) {
        console.error("Error loading activities:", err);
      } finally {
        setLoading(false);
      }
    }
    loadActivities();
  }, []);

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-[var(--md-muted)]">
        <Coins className="w-8 h-8 animate-spin text-[var(--md-green)] mb-3" />
        <p className="text-sm">Loading activity audit log...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        <Link href="/dashboard" className="md-btn-secondary p-2">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl md-display">Global Activity</h1>
          <p className="text-xs text-[var(--md-muted)]">
            Complete chronological audit log of all your expenses and settlements
          </p>
        </div>
      </div>

      <ActivityFeed
        activities={activities}
        extraFriendNames={friendNames}
        extraGroupNames={groupNames}
      />
    </div>
  );
}
