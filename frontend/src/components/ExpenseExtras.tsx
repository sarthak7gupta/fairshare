"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquare, Paperclip } from "lucide-react";
import { api, isGuestMode } from "@/lib/api";

type Comment = {
  id: string;
  body: string;
  created_at: string;
  author?: { name: string };
};

export function ExpenseCommentsPanel({ expenseId }: { expenseId: string }) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (isGuestMode()) {
      setComments(await api.getGuestExpenseComments(expenseId));
      return;
    }
    setComments(await api.listExpenseComments(expenseId));
  }, [expenseId]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const submit = async () => {
    if (!body.trim()) return;
    setSaving(true);
    try {
      if (isGuestMode()) await api.addGuestExpenseComment(expenseId, body.trim());
      else await api.addExpenseComment(expenseId, body.trim());
      setBody("");
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-2 border-t border-[var(--md-border)] pt-2">
      <button
        type="button"
        className="text-[10px] font-semibold text-[var(--md-green)] hover:underline"
        onClick={() => setOpen((v) => !v)}
      >
        <MessageSquare className="h-3 w-3 inline mr-1" />
        {open ? "Hide" : "Comments"}
      </button>
      {open ? (
        <div className="mt-2 space-y-2">
          {comments.length === 0 ? (
            <p className="text-[10px] text-[var(--md-muted)]">No comments yet.</p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="text-[11px] rounded-lg bg-[var(--md-surface-raised)] p-2">
                <p className="font-semibold">{c.author?.name ?? "You"}</p>
                <p className="text-[var(--md-ink)] mt-0.5">{c.body}</p>
              </div>
            ))
          )}
          <div className="flex gap-2">
            <input
              className="md-input text-xs flex-1 py-1.5"
              placeholder="Add a note…"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <button type="button" className="md-btn-secondary text-[10px] px-2" disabled={saving} onClick={() => void submit()}>
              Post
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ExpenseReceiptActions({
  expenseId,
  hasReceipt,
  guestReceiptUrl,
  onUploaded,
}: {
  expenseId: string;
  hasReceipt?: boolean;
  guestReceiptUrl?: string;
  onUploaded?: () => void;
}) {
  const [uploading, setUploading] = useState(false);

  const onFile = async (file: File | null) => {
    if (!file || isGuestMode()) return;
    setUploading(true);
    try {
      await api.uploadExpenseReceipt(expenseId, file);
      onUploaded?.();
    } finally {
      setUploading(false);
    }
  };

  if (isGuestMode()) {
    return (
      <div className="flex items-center gap-2 text-[10px]">
        <label className="text-[var(--md-muted)] cursor-pointer inline-flex items-center gap-1">
          <Paperclip className="h-3 w-3" />
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              void api.attachGuestReceipt(expenseId, f).then(() => onUploaded?.());
            }}
          />
          Attach receipt (local)
        </label>
        {guestReceiptUrl ? (
          <a
            className="text-[var(--md-green)] font-semibold hover:underline"
            href={guestReceiptUrl}
            target="_blank"
            rel="noreferrer"
          >
            View
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 text-[10px]">
      <label className="md-btn-secondary py-1 px-2 cursor-pointer">
        <Paperclip className="h-3 w-3 inline mr-1" />
        {uploading ? "Uploading…" : hasReceipt ? "Replace receipt" : "Add receipt"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
        />
      </label>
      {hasReceipt ? (
        <button
          type="button"
          className="text-[var(--md-green)] font-semibold hover:underline"
          onClick={() => void api.openExpenseReceipt(expenseId)}
        >
          View
        </button>
      ) : null}
    </div>
  );
}
