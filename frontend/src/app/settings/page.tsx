"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Globe,
  Clock,
  DollarSign,
  Sun,
  Moon,
  Download,
  Upload,
  Trash2,
  Check,
  HardDrive,
} from "lucide-react";
import { DEFAULT_CURRENCY, CURRENCY_OPTIONS, getSavedCurrency } from "@/lib/currency";
import { pushClientTimezoneToProfile, getClientTimezone } from "@/lib/clientTimezone";
import { readThemeMode, writeThemeMode } from "@/lib/theme";
import { getSavedLanguage, setSavedLanguage, t, LANGUAGES, Language } from "@/lib/i18n";
import { api, getCurrentUserStored, setCurrentUserStored } from "@/lib/api";
import { validateVpa } from "@/lib/vpa";
import { isLowDataMode, setLowDataMode } from "@/lib/lowData";

export default function SettingsPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentLang, setCurrentLang] = useState<Language>("en");
  const [currentCurrency, setCurrentCurrency] = useState(DEFAULT_CURRENCY);
  const [deviceTimezone, setDeviceTimezone] = useState("UTC");
  const [username, setUsername] = useState("");
  const [upiId, setUpiId] = useState("");
  const [venmoHandle, setVenmoHandle] = useState("");
  const [cashappTag, setCashappTag] = useState("");
  const [paypalMe, setPaypalMe] = useState("");
  const [revolutTag, setRevolutTag] = useState("");
  const [isDark, setIsDark] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [lowDataMode, setLowDataModeState] = useState(false);

  useEffect(() => {
    const user = getCurrentUserStored();
    setCurrentUser(user);
    setLowDataModeState(isLowDataMode());
    setCurrentLang(getSavedLanguage());

    setCurrentCurrency(getSavedCurrency());
    setDeviceTimezone(getClientTimezone());
    void pushClientTimezoneToProfile();
    setUsername(user?.username ?? "");
    setUpiId(user?.upi_id ?? "");
    setVenmoHandle(user?.venmo_handle ?? "");
    setCashappTag(user?.cashapp_tag ?? "");
    setPaypalMe(user?.paypal_me ?? "");
    setRevolutTag(user?.revolut_tag ?? "");

    setIsDark(readThemeMode() === "dark");
  }, []);

  const handleLanguageChange = (lang: Language) => {
    setCurrentLang(lang);
    setSavedLanguage(lang);
    triggerSaved();
  };

  const handleCurrencyChange = (curr: string) => {
    setCurrentCurrency(curr);
    localStorage.setItem("fairshare_currency", curr);
    triggerSaved();
  };

  const handleUsernameChange = async () => {
    const trimmed = username.trim().toLowerCase();
    if (trimmed.length < 3) return;
    try {
      const user = await api.updateProfile({ username: trimmed });
      setCurrentUserStored(user);
      setCurrentUser(user);
      setUsername(user.username ?? trimmed);
      triggerSaved();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not update username");
    }
  };

  const handleUpiChange = async () => {
    const trimmed = upiId.trim();
    if (trimmed) {
      const err = validateVpa(trimmed);
      if (err) {
        alert(err);
        return;
      }
    }
    try {
      const user = await api.updateProfile({ upi_id: trimmed });
      setCurrentUserStored(user);
      setCurrentUser(user);
      setUpiId(user.upi_id ?? "");
      triggerSaved();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not update UPI ID");
    }
  };

  const handlePaymentMethodsChange = async () => {
    try {
      const user = await api.updateProfile({
        upi_id: upiId.trim() || undefined,
        venmo_handle: venmoHandle.trim() || undefined,
        cashapp_tag: cashappTag.trim() || undefined,
        paypal_me: paypalMe.trim() || undefined,
        revolut_tag: revolutTag.trim() || undefined,
      });
      setCurrentUserStored(user);
      setCurrentUser(user);
      setVenmoHandle(user.venmo_handle ?? "");
      setCashappTag(user.cashapp_tag ?? "");
      setPaypalMe(user.paypal_me ?? "");
      setRevolutTag(user.revolut_tag ?? "");
      triggerSaved();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not update payment methods");
    }
  };

  const handleThemeChange = (dark: boolean) => {
    setIsDark(dark);
    writeThemeMode(dark ? "dark" : "light");
    triggerSaved();
  };

  const triggerSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleClearGuestData = () => {
    if (confirm("Are you sure you want to clear your local offline data? This cannot be undone.")) {
      localStorage.removeItem("fairshare_guest_data_v1");
      alert("Local data cleared.");
      window.location.reload();
    }
  };

  return (
    <div className="py-6 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="md-btn-secondary p-2">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl md-display">{t("settings", currentLang)}</h1>
            <p className="text-xs text-[var(--md-muted)]">
              Preferences work seamlessly offline and across accounts
            </p>
          </div>
        </div>

        {savedNotice && (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border border-[var(--md-green)] bg-[var(--md-green-soft)] text-[var(--md-green)]">
            <Check className="w-3.5 h-3.5" />
            Saved
          </span>
        )}
      </div>

      <div className="md-frame divide-y divide-[var(--md-border)] overflow-hidden">
        {/* 1. Language Setting */}
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[var(--md-green)]" />
            <h2 className="text-sm font-bold md-display">{t("language", currentLang)}</h2>
          </div>
          <p className="text-xs text-[var(--md-muted)]">
            Choose your preferred display language (15 Indian & International languages supported)
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {LANGUAGES.map((l) => {
              const isSelected = currentLang === l.code;
              return (
                <button
                  key={l.code}
                  onClick={() => handleLanguageChange(l.code)}
                  className={`md-choice ${isSelected ? "md-choice-selected" : ""}`}
                >
                  <div>
                    <p className="text-xs font-medium">{l.native}</p>
                    <p className="text-[10px] text-[var(--md-muted)]">{l.name}</p>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[var(--md-green)]" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Default Currency Setting */}
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[var(--md-green)]" />
            <h2 className="text-sm font-bold md-display">Default Currency</h2>
          </div>
          <p className="text-xs text-[var(--md-muted)]">
            Default currency for new expenses and settlements
          </p>

          <select
            className="md-input text-sm max-w-md"
            value={currentCurrency}
            onChange={(e) => handleCurrencyChange(e.target.value)}
          >
            {CURRENCY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} {c.code} — {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* 3. Timezone (automatic) */}
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--md-green)]" />
            <h2 className="text-sm font-bold md-display">Timezone</h2>
          </div>
          <p className="text-xs text-[var(--md-muted)]">
            Detected from your browser. Activity dates display in this zone (stored UTC on server).
          </p>
          <p className="md-input text-sm max-w-md font-mono text-[var(--md-ink)]">{deviceTimezone}</p>
        </div>

        {/* Profile username */}
        {!currentUser?.is_guest && (
          <div className="p-5 space-y-3">
            <h2 className="text-sm font-bold md-display">Username</h2>
            <p className="text-xs text-[var(--md-muted)]">
              Unique handle for invites (3–32 characters: letters, numbers, underscore)
            </p>
            <div className="flex flex-col sm:flex-row gap-2 max-w-md">
              <input
                className="md-input text-sm font-mono flex-1"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="your_handle"
              />
              <button type="button" className="md-btn-secondary text-xs shrink-0" onClick={() => void handleUsernameChange()}>
                Save username
              </button>
            </div>
          </div>
        )}

        {!currentUser?.is_guest && (
          <div className="p-5 space-y-3">
            <h2 className="text-sm font-bold md-display">UPI ID</h2>
            <p className="text-xs text-[var(--md-muted)]">
              Used for QR settle-up when friends owe you (optional). Visible to group members who can pay you.
              Stored only for settle-up — not shared outside your groups.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 max-w-md">
              <input
                className="md-input text-sm font-mono flex-1"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="name@upi"
              />
              <button type="button" className="md-btn-secondary text-xs shrink-0" onClick={() => void handleUpiChange()}>
                Save UPI
              </button>
            </div>
          </div>
        )}

        {!currentUser?.is_guest && (
          <div className="p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold md-display">P2P Payment Handles (US / Global)</h2>
              <p className="text-xs text-[var(--md-muted)] mt-0.5">
                Autofills 1-tap payment buttons and QR links when friends settle up with you across Venmo, Cash App, PayPal, and Revolut.
              </p>
            </div>

            <div className="space-y-3 max-w-md">
              <div>
                <label className="text-[11px] font-semibold text-[var(--md-muted)] block mb-1">Venmo Handle</label>
                <input
                  className="md-input text-sm font-mono"
                  value={venmoHandle}
                  onChange={(e) => setVenmoHandle(e.target.value)}
                  placeholder="@your-handle"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[var(--md-muted)] block mb-1">Cash App $cashtag</label>
                <input
                  className="md-input text-sm font-mono"
                  value={cashappTag}
                  onChange={(e) => setCashappTag(e.target.value)}
                  placeholder="$yourtag"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[var(--md-muted)] block mb-1">PayPal.me Handle / URL</label>
                <input
                  className="md-input text-sm font-mono"
                  value={paypalMe}
                  onChange={(e) => setPaypalMe(e.target.value)}
                  placeholder="paypal.me/yourname"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[var(--md-muted)] block mb-1">Revolut @tag / URL</label>
                <input
                  className="md-input text-sm font-mono"
                  value={revolutTag}
                  onChange={(e) => setRevolutTag(e.target.value)}
                  placeholder="revolut.me/yourtag"
                />
              </div>

              <button
                type="button"
                className="md-btn-primary text-xs w-full py-2.5 font-bold"
                onClick={() => void handlePaymentMethodsChange()}
              >
                Save Payment Handles
              </button>
            </div>
          </div>
        )}

        <div className="p-5 space-y-3">
          <h2 className="text-sm font-bold md-display">Low-data mode</h2>
          <p className="text-xs text-[var(--md-muted)]">
            Lighter dashboard activity feed for slow mobile networks (Jio 4G, etc.).
          </p>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={lowDataMode}
              onChange={(e) => {
                setLowDataModeState(e.target.checked);
                setLowDataMode(e.target.checked);
                triggerSaved();
              }}
            />
            <span>Enable low-data mode</span>
          </label>
        </div>

        {/* 4. Theme Setting */}
        <div className="p-5 space-y-3">
          <h2 className="text-sm font-bold md-display">Interface Theme</h2>
          <div className="flex gap-3">
            <button
              onClick={() => handleThemeChange(true)}
              className={`md-theme-pill ${isDark ? "md-theme-pill-selected" : ""}`}
            >
              <Moon className="w-4 h-4" />
              Dark
            </button>

            <button
              onClick={() => handleThemeChange(false)}
              className={`md-theme-pill ${!isDark ? "md-theme-pill-selected" : ""}`}
            >
              <Sun className="w-4 h-4 text-[var(--md-amber)]" />
              Light (Default)
            </button>
          </div>
        </div>

        {/* 5. Local Storage & Guest Data Manager */}
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[var(--md-green)]" />
            <h2 className="text-sm font-bold md-display">Offline Storage & Data</h2>
          </div>
          <p className="text-xs text-[var(--md-muted)]">
            Export full JSON data backups or reset browser cache
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={async () => {
                const data = await api.exportData();
                const blob = new Blob([JSON.stringify(data, null, 2)], {
                  type: "application/json",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `fairshare_backup_${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
              }}
              className="md-btn-secondary text-xs py-2"
            >
              <Download className="w-3.5 h-3.5" />
              Download JSON Backup
            </button>

            <button onClick={handleClearGuestData} className="md-danger-btn">
              <Trash2 className="w-3.5 h-3.5" />
              Clear Local Cache
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
