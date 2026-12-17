"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  Download,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sun,
  Upload,
} from "lucide-react";
import { FairshareLogo } from "@/components/FairshareLogo";
import { ToastHost } from "@/components/ToastHost";
import { api, clearToken, getCurrentUserStored, getToken, isGuestMode } from "@/lib/api";
import { pushClientTimezoneToProfile } from "@/lib/clientTimezone";
import { readThemeMode, writeThemeMode, type ThemeMode } from "@/lib/theme";
import "@/theme/market-day/market-day.css";

export function FairshareShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<ReturnType<typeof getCurrentUserStored>>(null);
  const [mode, setMode] = useState<ThemeMode>("light");
  const [mounted, setMounted] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [backendOnline, setBackendOnline] = useState(true);

  const refreshUser = () => setUser(getCurrentUserStored());

  useEffect(() => {
    const onStatus = (e: Event) => {
      const detail = (e as CustomEvent<{ ok: boolean }>).detail;
      if (detail) setBackendOnline(detail.ok);
    };
    window.addEventListener("fairshare-backend-status", onStatus);
    return () => window.removeEventListener("fairshare-backend-status", onStatus);
  }, []);

  useEffect(() => {
    setMode(readThemeMode());
    refreshUser();
    setMounted(true);
    if (getToken() && !isGuestMode()) {
      void pushClientTimezoneToProfile();
    }

    const onTheme = () => setMode(readThemeMode());
    window.addEventListener("fairshare-theme-changed", onTheme);
    window.addEventListener("storage", onTheme);
    return () => {
      window.removeEventListener("fairshare-theme-changed", onTheme);
      window.removeEventListener("storage", onTheme);
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.colorScheme = mode;
  }, [mode]);

  useEffect(() => {
    refreshUser();
  }, [pathname]);

  const toggleTheme = () => {
    const next: ThemeMode = mode === "light" ? "dark" : "light";
    setMode(next);
    writeThemeMode(next);
  };

  const handleExport = async () => {
    try {
      setSyncing(true);
      const data = await api.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fairshare_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      alert(`Failed to export data: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setSyncing(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        setSyncing(true);
        const json = JSON.parse(evt.target?.result as string);
        await api.importData(json);
        alert("Data imported successfully!");
        window.location.reload();
      } catch (err: unknown) {
        alert(`Failed to import data: ${err instanceof Error ? err.message : "Unknown error"}`);
      } finally {
        setSyncing(false);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleLogout = () => {
    clearToken();
    router.push("/");
  };

  const logoHref = user ? "/dashboard" : "/";
  const showAppNav = Boolean(user) && pathname !== "/";
  const showLandingNav = pathname === "/" && !showAppNav;

  const LANDING_NAV: { href: string; label: string; short: string }[] = [
    { href: "#get-started", label: "Get started", short: "Start" },
    { href: "#how-it-works", label: "How it works", short: "How" },
    { href: "#simplified-debts", label: "Simplified debts", short: "Debts" },
    { href: "#guest-vs-account", label: "Guest vs account", short: "Guest" },
    { href: "#compare", label: "vs Splitwise", short: "Compare" },
    { href: "#security-privacy", label: "Security & Privacy", short: "Privacy" },
  ];

  const navLink = (href: string, label: string, icon: React.ReactNode, match: boolean) => (
    <Link
      href={href}
      className={`md-nav-link inline-flex items-center gap-1.5 ${match ? "md-nav-link-active" : ""}`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </Link>
  );

  return (
    <div
      className="market-day-root min-h-screen flex flex-col transition-colors duration-200"
      data-md-mode={mounted ? mode : "light"}
    >
      {showAppNav && !isGuestMode() && !backendOnline && (
        <div
          className="bg-[var(--md-danger)] text-white text-center text-sm font-medium py-2 px-4"
          role="alert"
        >
          Cannot reach the Fairshare server. Data may be stale until the backend is running again.
        </div>
      )}
      <header className="md-band sticky top-0 z-50 border-b border-[var(--md-border)]">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <Link href={logoHref} className="md-display shrink-0">
            <FairshareLogo
              size="md"
              wordmarkClassName="text-lg font-black tracking-tight text-[var(--md-band-fg)]"
              boxClassName="bg-[var(--md-band-fg)]/20 text-[var(--md-band-fg)] shadow-none"
            />
          </Link>

          {showLandingNav ? (
            <nav
              className="flex flex-1 flex-wrap items-center justify-center gap-0.5 min-w-0 order-3 w-full lg:order-none lg:w-auto lg:max-w-2xl lg:mx-2"
              aria-label="Page sections"
            >
              {LANDING_NAV.map((item) => (
                <a key={item.href} href={item.href} className="md-nav-link text-[11px] sm:text-xs px-2 py-1">
                  <span className="sm:hidden">{item.short}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </a>
              ))}
            </nav>
          ) : null}

          <div className="flex flex-wrap items-center gap-1 sm:gap-2 shrink-0 ml-auto">
            {showAppNav && (
              <>
                {navLink(
                  "/dashboard",
                  "Dashboard",
                  <LayoutDashboard className="h-3.5 w-3.5" />,
                  pathname === "/dashboard"
                )}
                {navLink(
                  "/activity",
                  "Activity",
                  <Activity className="h-3.5 w-3.5" />,
                  pathname === "/activity"
                )}
                {!isGuestMode() &&
                  navLink(
                    "/analytics",
                    "Analytics",
                    <BarChart3 className="h-3.5 w-3.5" />,
                    pathname === "/analytics"
                  )}
                {navLink(
                  "/settings",
                  "Settings",
                  <Settings className="h-3.5 w-3.5" />,
                  pathname === "/settings"
                )}
                <span className="hidden sm:block w-px h-4 bg-[var(--md-band-fg)]/20 mx-1" />
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={syncing}
                  className="md-nav-icon-btn"
                  title="Export Data as JSON"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImportFile}
                  accept=".json"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={syncing}
                  className="md-nav-icon-btn"
                  title="Import Data from JSON"
                >
                  <Upload className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            {!user && pathname === "/" && (
              <Link href="/settings" className="md-nav-icon-btn" title="Settings">
                <Settings className="h-4 w-4" />
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="md-nav-icon-btn flex items-center gap-1.5 px-2.5 md-display text-xs font-bold"
              title={mode === "light" ? "Switch to dark mode" : "Switch to light mode"}
            >
              {mode === "light" ? (
                <>
                  <Moon className="h-4 w-4" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              ) : (
                <>
                  <Sun className="h-4 w-4" />
                  <span className="hidden sm:inline">Light</span>
                </>
              )}
            </button>

            {user && (
              <>
                <span className="hidden sm:block w-px h-4 bg-[var(--md-band-fg)]/20 mx-1" />
                <div className="flex items-center gap-2 pl-1">
                  {user.is_guest && (
                    <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-[var(--md-band-fg)]/15">
                      Guest
                    </span>
                  )}
                  <div className="w-7 h-7 rounded-full bg-[var(--md-band-fg)]/20 flex items-center justify-center font-bold text-[11px]">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-xs font-semibold hidden md:inline max-w-[8rem] truncate">
                    {user.name}
                  </span>
                  {user.is_guest ? (
                    <button type="button" onClick={handleLogout} className="md-btn-green text-xs py-1 px-2">
                      Sign in
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="md-nav-icon-btn"
                      title="Log out"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">{children}</main>
      <ToastHost />
    </div>
  );
}
