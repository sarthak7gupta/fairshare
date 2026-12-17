"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users, ArrowRight, AlertCircle, LogIn } from "lucide-react";
import { api, ApiError, getToken, isGuestMode } from "@/lib/api";

export default function JoinGroupPage({ params }: { params: Promise<{ code: string }> }) {
  const router = useRouter();
  const resolvedParams = use(params);
  const inviteCode = resolvedParams.code;

  const [groupName, setGroupName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signedIn = Boolean(getToken()) && !isGuestMode();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const preview = await api.previewGroupInvite(inviteCode);
        if (!cancelled) setGroupName(preview.name);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Invalid or expired invite");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [inviteCode]);

  const handleJoin = async () => {
    setJoining(true);
    setError(null);
    try {
      const grp = await api.joinGroupByInvite(inviteCode);
      router.push(`/groups/${grp.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not join group");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="py-12 max-w-md mx-auto px-4">
      <div className="md-card-raised p-8">
        <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-950/60 rounded-2xl flex items-center justify-center text-emerald-600 mx-auto mb-4">
          <Users className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-center mb-1">Join a Fairshare group</h1>
        <p className="text-xs text-center text-[var(--md-muted)] mb-6">
          Invite code <span className="font-mono">{inviteCode}</span>
        </p>

        {error ? (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-600 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {!signedIn ? (
          <div className="space-y-4 text-center">
            {groupName ? (
              <p className="text-sm">
                You were invited to <strong>{groupName}</strong>.
              </p>
            ) : null}
            <p className="text-sm text-[var(--md-muted)]">
              Sign in or create an account to accept this invite. Guest mode cannot join shared groups.
            </p>
            <Link
              href={`/?join=${encodeURIComponent(inviteCode)}`}
              className="md-btn-green w-full inline-flex items-center justify-center gap-2 text-sm py-3"
            >
              <LogIn className="w-4 h-4" />
              Sign in to join
            </Link>
          </div>
        ) : loading ? (
          <p className="text-sm text-center text-[var(--md-muted)]">Loading invite…</p>
        ) : groupName && signedIn ? (
          <div className="space-y-4">
            <p className="text-sm text-center">
              You were invited to <strong>{groupName}</strong>.
            </p>
            <button
              type="button"
              disabled={joining}
              onClick={() => void handleJoin()}
              className="md-btn-green w-full py-3 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {joining ? "Joining…" : "Join group"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
