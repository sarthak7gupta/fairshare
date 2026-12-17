"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Sparkles, Plus, Zap } from "lucide-react";
import Link from "next/link";
import { api, getToken } from "@/lib/api";
import { FairshareLogo } from "@/components/FairshareLogo";

function QuickAddContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [promptText, setPromptText] = useState("");
  const [groups, setGroups] = useState<any[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.push("/");
      return;
    }
    // Prefill from query params if coming from shortcut or Siri URL
    const qDesc = searchParams.get("desc") || searchParams.get("description");
    const qAmount = searchParams.get("amount");
    const qGroup = searchParams.get("group") || searchParams.get("group_name");
    const qText = searchParams.get("text");

    if (qText) setPromptText(qText);
    if (qDesc) setDescription(qDesc);
    if (qAmount) setAmount(qAmount);

    api.getDashboardSummary()
      .then((summary) => {
        const grps = summary.groups || [];
        setGroups(grps);
        if (qGroup) {
          const match = grps.find(
            (g: any) => g.id === qGroup || g.name.toLowerCase().includes(qGroup.toLowerCase())
          );
          if (match) setSelectedGroupId(match.id);
        } else if (grps.length > 0) {
          setSelectedGroupId(grps[0].id);
        }
      })
      .catch((err) => console.warn("Failed to load groups:", err));
  }, [router, searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      let payload: any = {};
      if (promptText.trim()) {
        payload.text = promptText.trim();
        if (selectedGroupId) payload.group_id = selectedGroupId;
      } else {
        if (!amount || parseFloat(amount) <= 0) {
          throw new Error("Please enter an amount");
        }
        payload = {
          description: description.trim() || "Quick Expense",
          amount: parseFloat(amount),
          group_id: selectedGroupId || undefined,
          currency,
        };
      }

      const res = await api.quickAddExpense(payload);
      if (res?.group_id) {
        router.push(`/groups/${res.group_id}`);
      } else {
        router.push("/dashboard");
      }
    } catch (err: any) {
      setError(err?.message || "Could not add expense");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--md-bg)] p-4 sm:p-6 flex flex-col items-center justify-center">
      <div className="max-w-md w-full space-y-6">
        <header className="flex items-center justify-between">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-sm text-[var(--md-muted)] hover:text-slate-800 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
          <FairshareLogo size="sm" />
        </header>

        <main className="md-card-raised p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-900 dark:text-white">Quick Add Expense</h1>
              <p className="text-xs text-[var(--md-muted)]">Fast text, voice, or shortcut entry</p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Natural Language / Voice input box */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--md-muted)] block mb-1.5 flex items-center justify-between">
                <span>Natural Language Entry</span>
                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-normal">Auto-parses text & amount</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Dinner with Goa trip 450"
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                className="w-full text-sm p-3 rounded-xl border border-[var(--md-border)] bg-[var(--md-surface)] focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <p className="text-[11px] text-[var(--md-muted)] mt-1">
                Type or dictate anything with an amount. Or fill individual fields below.
              </p>
            </div>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-[var(--md-border)]" />
              <span className="flex-shrink mx-3 text-[10px] uppercase font-bold text-[var(--md-muted)]">
                Or Structured
              </span>
              <div className="flex-grow border-t border-[var(--md-border)]" />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="text-xs font-bold text-[var(--md-muted)] block mb-1">Amount</label>
                <input
                  type="number"
                  step="any"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full text-sm p-2.5 rounded-lg border border-[var(--md-border)] bg-[var(--md-surface)] font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[var(--md-muted)] block mb-1">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full text-sm p-2.5 rounded-lg border border-[var(--md-border)] bg-[var(--md-surface)]"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-[var(--md-muted)] block mb-1">Description</label>
              <input
                type="text"
                placeholder="What was it for?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-sm p-2.5 rounded-lg border border-[var(--md-border)] bg-[var(--md-surface)]"
              />
            </div>

            {groups.length > 0 && (
              <div>
                <label className="text-xs font-bold text-[var(--md-muted)] block mb-1">Target Group</label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="w-full text-sm p-2.5 rounded-lg border border-[var(--md-border)] bg-[var(--md-surface)]"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>{loading ? "Adding Expense..." : "Add Expense Now"}</span>
            </button>
          </form>
        </main>
      </div>
    </div>
  );
}

export default function QuickAddPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading quick add...</div>}>
      <QuickAddContent />
    </Suspense>
  );
}
