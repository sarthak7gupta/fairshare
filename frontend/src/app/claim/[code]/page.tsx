"use client";

import React, { useState, use } from "react";
import { useRouter } from "next/navigation";
import { Coins, UserCheck, ArrowRight, AlertCircle } from "lucide-react";
import { api, setCurrentUserStored, setToken } from "@/lib/api";
import { PASSWORD_REQUIREMENTS_HINT, validatePassword } from "@/lib/password";

export default function ClaimAccountPage({ params }: { params: Promise<{ code: string }> }) {
  const router = useRouter();
  const resolvedParams = use(params);
  const claimCode = resolvedParams.code;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const pwdErr = validatePassword(password);
    if (pwdErr) {
      setError(pwdErr);
      setLoading(false);
      return;
    }

    try {
      const res = await api.claimGhost({
        claim_code: claimCode,
        email,
        password,
        name: name.trim() || undefined,
      });
      setToken(res.access_token);
      setCurrentUserStored(res.user);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Failed to claim account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-12 max-w-md mx-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-xl">
        <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-950/60 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-4 mx-auto">
          <UserCheck className="w-6 h-6" />
        </div>

        <h1 className="text-2xl font-bold text-center text-slate-900 dark:text-slate-100 mb-1">
          Claim Your Fairshare Account
        </h1>
        <p className="text-xs text-center text-slate-500 mb-6">
          A friend added you to a group expense. Set your login details to view and settle balances.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex items-center gap-2 text-rose-600 dark:text-rose-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleClaim} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Your Name (Optional update)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your preferred display name"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Create Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
              minLength={8}
            />
            <p className="text-[11px] text-slate-500 mt-1">{PASSWORD_REQUIREMENTS_HINT}</p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 shadow-md disabled:opacity-50 mt-2"
          >
            {loading ? "Claiming..." : "Claim Account & Continue"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
