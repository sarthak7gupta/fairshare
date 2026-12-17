"use client";

import { useEffect, useState } from "react";
import { Shield } from "lucide-react";
import { api } from "@/lib/api";

const KEY_STORAGE = "fairshare_admin_key";

export default function AdminPage() {
  const [adminKey, setAdminKey] = useState("");
  const [metrics, setMetrics] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem(KEY_STORAGE);
    if (saved) {
      setAdminKey(saved);
      void load(saved);
    }
  }, []);

  const load = async (key: string) => {
    setLoading(true);
    setError(null);
    try {
      const m = await api.getAdminMetrics(key);
      setMetrics(m);
      sessionStorage.setItem(KEY_STORAGE, key);
    } catch {
      setError("Invalid key or admin API disabled (set ADMIN_API_KEY on backend).");
      setMetrics(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl md-display flex items-center gap-2">
        <Shield className="h-7 w-7 text-[var(--md-green)]" />
        Developer admin
      </h1>
      <p className="text-sm text-[var(--md-muted)]">
        Aggregate usage only — no emails, names, or expense text. Set{" "}
        <code className="text-xs">ADMIN_API_KEY</code> in backend env.
      </p>

      <div className="md-card p-4 flex gap-2">
        <input
          type="password"
          className="md-input flex-1 font-mono text-sm"
          placeholder="Admin API key"
          value={adminKey}
          onChange={(e) => setAdminKey(e.target.value)}
        />
        <button
          type="button"
          className="md-btn-primary text-sm"
          disabled={loading || !adminKey}
          onClick={() => void load(adminKey)}
        >
          Load
        </button>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      {metrics && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              ["Users", metrics.users_total],
              ["Registered", metrics.users_registered],
              ["Ghosts", metrics.ghost_users],
              ["Groups", metrics.groups],
              ["Expenses", metrics.expenses],
              ["Settlements", metrics.settlements],
            ].map(([label, val]) => (
              <div key={label as string} className="md-card p-3">
                <p className="text-[10px] font-black uppercase text-[var(--md-muted)]">{label}</p>
                <p className="text-lg font-bold font-mono">{val}</p>
              </div>
            ))}
          </div>

          <div className="md-card p-4">
            <p className="text-xs font-black uppercase text-[var(--md-muted)] mb-2">Volume by currency</p>
            <pre className="text-xs font-mono overflow-x-auto">
              {JSON.stringify(metrics.volume_by_currency, null, 2)}
            </pre>
          </div>

          <div className="md-card p-4">
            <p className="text-xs font-black uppercase text-[var(--md-muted)] mb-2">Expenses by category</p>
            <ul className="text-sm space-y-1">
              {Object.entries(metrics.expenses_by_category || {}).map(([cat, n]) => (
                <li key={cat} className="flex justify-between">
                  <span>{metrics.category_labels?.[cat] || cat}</span>
                  <span className="font-mono">{n as number}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
