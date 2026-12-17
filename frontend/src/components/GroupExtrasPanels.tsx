"use client";

import { useCallback, useEffect, useState } from "react";
import { Link2, Mail, Pause, Play, Repeat } from "lucide-react";
import { api, isGuestMode } from "@/lib/api";
import { formatMoney } from "@/lib/currency";
import { showToast } from "@/lib/toast";

type Recurring = {
  id: string;
  description: string;
  amount: number;
  currency: string;
  interval_days: number;
  active: boolean;
  next_run_at: string;
};

export function GroupRecurringPanel({
  groupId,
  currency,
  payerId,
  participantIds,
}: {
  groupId: string;
  currency: string;
  payerId: string;
  participantIds: string[];
}) {
  const [rows, setRows] = useState<Recurring[]>([]);
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [days, setDays] = useState("30");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (isGuestMode()) return;
    try {
      setRows(await api.listRecurringExpenses(groupId));
    } catch {
      setRows([]);
    }
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (isGuestMode()) {
    return (
      <p className="text-xs text-[var(--md-muted)]">
        Recurring expenses need a signed-in account (server scheduler posts them automatically).
      </p>
    );
  }

  const create = async () => {
    const parsed = parseFloat(amount);
    if (!desc.trim() || !Number.isFinite(parsed) || parsed <= 0) return;
    setLoading(true);
    try {
      await api.createRecurringExpense(groupId, {
        description: desc.trim(),
        amount: parsed,
        currency,
        payer_id: payerId,
        participant_ids: participantIds,
        interval_days: parseInt(days, 10) || 30,
      });
      setDesc("");
      setAmount("");
      await load();
      showToast("Recurring expense scheduled");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not create recurring expense");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-black uppercase text-[var(--md-muted)]">
        <Repeat className="h-3.5 w-3.5 text-[var(--md-green)]" />
        Recurring
      </div>
      <div className="grid sm:grid-cols-3 gap-2">
        <input
          className="md-input text-sm sm:col-span-1"
          placeholder="Rent, subscription…"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
        <input
          className="md-input text-sm font-mono"
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <input
          className="md-input text-sm font-mono"
          placeholder="Every N days"
          value={days}
          onChange={(e) => setDays(e.target.value)}
        />
      </div>
      <button type="button" className="md-btn-secondary text-xs py-2" disabled={loading} onClick={() => void create()}>
        Add recurring expense
      </button>
      {rows.length === 0 ? (
        <p className="text-xs text-[var(--md-muted)]">No recurring templates yet.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id} className="md-card p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <p className="font-semibold">{r.description}</p>
                <p className="text-xs text-[var(--md-muted)]">
                  {formatMoney(r.amount, r.currency)} · every {r.interval_days} days
                  {r.active ? "" : " · paused"}
                </p>
              </div>
              <button
                type="button"
                className="md-btn-secondary text-[10px] py-1 px-2"
                onClick={async () => {
                  if (r.active) await api.pauseRecurringExpense(r.id);
                  else await api.resumeRecurringExpense(r.id);
                  await load();
                }}
              >
                {r.active ? (
                  <>
                    <Pause className="h-3 w-3 inline mr-1" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 inline mr-1" />
                    Resume
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function GroupInvitePanel({ groupId, inviteCode }: { groupId: string; inviteCode?: string | null }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !inviteCode) return;
    setLink(`${window.location.origin}/join/${inviteCode}`);
  }, [inviteCode]);

  if (isGuestMode()) {
    return <p className="text-xs text-[var(--md-muted)]">Invite links are available after you sign in.</p>;
  }

  const copyLink = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    showToast("Invite link copied");
  };

  const sendEmail = async () => {
    if (!email.trim()) return;
    setSending(true);
    setStatus(null);
    try {
      const res = await api.emailGroupInvite(groupId, { email: email.trim(), message: message.trim() || undefined });
      setStatus(res.detail);
      if (res.invite_url) setLink(res.invite_url);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-black uppercase text-[var(--md-muted)]">
        <Link2 className="h-3.5 w-3.5 text-[var(--md-green)]" />
        Invite
      </div>
      {link ? (
        <div className="flex flex-wrap gap-2 items-center">
          <code className="text-[10px] font-mono break-all flex-1 min-w-[12rem] p-2 rounded-lg bg-[var(--md-surface-raised)] border border-[var(--md-border)]">
            {link}
          </code>
          <button type="button" className="md-btn-secondary text-xs py-2" onClick={() => void copyLink()}>
            Copy link
          </button>
        </div>
      ) : null}
      <div className="grid sm:grid-cols-2 gap-2">
        <input
          className="md-input text-sm"
          type="email"
          placeholder="friend@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className="md-input text-sm"
          placeholder="Optional note"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      <button type="button" className="md-btn-secondary text-xs py-2 w-fit" disabled={sending} onClick={() => void sendEmail()}>
        <Mail className="h-3.5 w-3.5 inline mr-1" />
        Email invite
      </button>
      {status ? <p className="text-xs text-[var(--md-muted)]">{status}</p> : null}
    </div>
  );
}
