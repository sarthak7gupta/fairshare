"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Ban,
  Check,
  CheckCircle2,
  Cloud,
  EyeOff,
  GitMerge,
  HardDriveDownload,
  IndianRupee,
  Layers,
  Clock,
  Lock,
  QrCode,
  Receipt,
  Server,
  ShieldCheck,
  Smartphone,
  UserRound,
  UserSearch,
  UserPlus,
  Users,
  LogIn,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { LandingDebtFlowSvg } from "@/components/landing/LandingDebtFlowSvg";
import { LandingProductPreview } from "@/components/landing/LandingProductPreview";
import { FairshareLogo } from "@/components/FairshareLogo";
import { api, enableGuestMode, getToken, isGuestMode, setCurrentUserStored, setToken } from "@/lib/api";
import { localStore } from "@/lib/localStore";
import { PASSWORD_REQUIREMENTS_HINT, validatePassword } from "@/lib/password";
import { validateVpa } from "@/lib/vpa";

const LANDING_ICON_CHIP =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--md-green-soft)] text-[var(--md-green)]";

/** Guest CTAs — person icon = no account required */
const GUEST_CTA_ICON_CHIP_FORM = LANDING_ICON_CHIP;

const PERKS = [
  "Generous fair-use limits on free accounts",
  "Debt simplification included",
  "Guest mode — splits on your device (JSON export)",
  "INR-first · 36+ currencies in Settings",
  "Dates in your device timezone — no manual TZ picker",
  "UPI QR settle-up with a free account",
  "No ads or countdown timers",
  "Strict privacy — zero data sharing or commercial tracking",
  "Analytics & audit CSV when you sign in",
  "iOS & Android app — same features, optional guest mode",
];

const SECURITY_ASSURANCES = [
  {
    icon: Lock,
    title: "Strict Purpose Limitation",
    formalCovenant: "We do not use your data for any other purpose.",
    description:
      "All expense sums, split weights, group memberships, and settlement notes are utilized exclusively to calculate net balances and reconcile shared ledgers. We never process user records for advertising, behavioral profiling, credit scoring, or machine learning training.",
  },
  {
    icon: EyeOff,
    title: "Absolute Zero Third-Party Sharing",
    formalCovenant: "Nor do we share it with anyone at all.",
    description:
      "We maintain a strict zero-disclosure architecture. We do not sell, rent, monetize, trade, or share your personal, transaction, or financial information with third-party aggregators, advertisers, analytics networks, or external affiliates under any circumstances.",
  },
  {
    icon: HardDriveDownload,
    title: "Client-Side Isolation in Guest Mode",
    formalCovenant: "Zero server footprint when unauthenticated.",
    description:
      "Guest mode keeps all records entirely inside your local device sandbox. Data never touches our cloud servers until you choose to create an account or export.",
  },
  {
    icon: ShieldCheck,
    title: "Cryptographic Safeguards & Sovereignty",
    formalCovenant: "TLS encryption, salted hashing & complete data ownership.",
    description:
      "All communications are encrypted in transit via modern TLS. Credentials use cryptographically salted bcrypt hashing. Export your full dataset anytime via unencrypted JSON or exercise immediate, permanent erasure.",
  },
];

const HOW_IT_WORKS = [
  {
    icon: Users,
    title: "Create a group or friend",
    body: "Guest: local names only. Account: usernames, ghosts, and 1-on-1 friend ledger.",
  },
  {
    icon: Receipt,
    title: "Log who paid what",
    body: "Equal, exact, percent, or shares. Pick default currency in Settings; each group keeps its own.",
  },
  {
    icon: QrCode,
    title: "Settle with UPI",
    body: "Simplified debts + QR/deep link when payee UPI is on profile (registered users).",
  },
];

const COMPARE_ROWS: {
  label: string;
  icon: LucideIcon;
  splitwise: string;
  fairshare: string;
}[] = [
  { label: "Add expense speed", icon: Zap, splitwise: "10s wait on free tier", fairshare: "Instant" },
  { label: "Debt simplification", icon: GitMerge, splitwise: "Yes (free tier)", fairshare: "Included, no Pro upsell" },
  {
    label: "Guest / no account",
    icon: HardDriveDownload,
    splitwise: "Account required",
    fairshare: "Local browser storage",
  },
  {
    label: "Default currency",
    icon: IndianRupee,
    splitwise: "Locale / group setting",
    fairshare: "INR default + 36+ ISO codes in Settings",
  },
  {
    label: "Timezone for dates",
    icon: Clock,
    splitwise: "Manual / account setting",
    fairshare: "Auto from browser or phone",
  },
  {
    label: "Multi-currency nets",
    icon: Layers,
    splitwise: "Yes",
    fairshare: "Per-currency breakdown",
  },
  {
    label: "Usernames & ghosts",
    icon: UserSearch,
    splitwise: "Email invites",
    fairshare: "Handle lookup + placeholders",
  },
  {
    label: "UPI settle-up",
    icon: QrCode,
    splitwise: "Not built-in (record payment only)",
    fairshare: "Built-in QR + UPI deep link",
  },
  {
    label: "iOS & Android apps",
    icon: Smartphone,
    splitwise: "Native App Store / Play",
    fairshare: "Expo app in repo · EAS builds",
  },
  { label: "Your own server", icon: Server, splitwise: "No", fairshare: "Docker self-host (optional)" },
  { label: "Ads on free tier", icon: Ban, splitwise: "Yes", fairshare: "None" },
];

/** Landing copy — keep aligned with docs/GUEST-MODE.md and guestCapabilities.ts */
const GUEST_ACCOUNT_ROWS: {
  label: string;
  icon: LucideIcon;
  guest: string;
  account: string;
}[] = [
  { label: "Groups & split modes", icon: Users, guest: "Yes — on your device", account: "Yes — synced" },
  { label: "Debt simplification", icon: GitMerge, guest: "Yes", account: "Yes" },
  { label: "Record settlements", icon: Receipt, guest: "Yes", account: "Yes" },
  { label: "Activity history", icon: HardDriveDownload, guest: "Local log", account: "Full log + filters" },
  { label: "JSON export / import", icon: HardDriveDownload, guest: "Yes", account: "Yes + cloud backup" },
  {
    label: "Fair-use limits",
    icon: Layers,
    guest: "10 groups · 100 tx/group",
    account: "200 groups · 5000 tx/scope",
  },
  { label: "Multi-device sync", icon: Cloud, guest: "No", account: "Yes" },
  {
    label: "iOS & Android app",
    icon: Smartphone,
    guest: "Yes — on device",
    account: "Yes — same login as web",
  },
  { label: "Friend ledger (1:1)", icon: UserSearch, guest: "Yes — on device", account: "Yes" },
  { label: "Add people", icon: Users, guest: "Local names only", account: "Username lookup + ghosts" },
  { label: "UPI QR settle-up", icon: QrCode, guest: "Notes only", account: "QR from profile UPI" },
  { label: "Spend analytics", icon: BarChart3, guest: "No", account: "Charts + categories" },
  { label: "Audit CSV export", icon: Receipt, guest: "No", account: "Per-group CSV" },
  { label: "Edit expenses", icon: Zap, guest: "Delete & re-add", account: "Full edit" },
];

function CompareCell({ value, positive }: { value: string; positive?: boolean }) {
  const isNo = /^no$/i.test(value.trim());
  const showCheck = positive ?? (!isNo && !/^delete/i.test(value));
  return (
    <span
      className={`text-xs flex items-center justify-center gap-1 text-center ${
        isNo ? "text-[var(--md-muted)]" : "font-semibold text-[var(--md-ink)]"
      }`}
    >
      {showCheck && !isNo ? (
        <Check className="h-3.5 w-3.5 shrink-0 text-[var(--md-green)]" aria-hidden />
      ) : null}
      {value}
    </span>
  );
}

export default function Home() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [upiId, setUpiId] = useState("");
  const [mergeGuestData, setMergeGuestData] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const postAuthPath = () => {
    if (typeof window === "undefined") return "/dashboard";
    const join = new URLSearchParams(window.location.search).get("join");
    return join ? `/join/${encodeURIComponent(join)}` : "/dashboard";
  };

  useEffect(() => {
    if (!getToken()) return;
    router.replace(postAuthPath());
  }, [router]);

  const handleGuest = () => {
    enableGuestMode();
    router.push("/dashboard");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isLogin) {
        const res = await api.login({ email, password });
        setToken(res.access_token);
        setCurrentUserStored(res.user);
      } else {
        const pwdErr = validatePassword(password);
        if (pwdErr) {
          setError(pwdErr);
          setLoading(false);
          return;
        }
        if (upiId.trim()) {
          const vpaErr = validateVpa(upiId);
          if (vpaErr) {
            setError(vpaErr);
            setLoading(false);
            return;
          }
        }
        const merge_guest_data =
          isGuestMode() && mergeGuestData ? await localStore.exportData() : undefined;
        const res = await api.register({
          name,
          username,
          email,
          password,
          upi_id: upiId || undefined,
          merge_guest_data: merge_guest_data as Record<string, unknown> | undefined,
        });
        setToken(res.access_token);
        setCurrentUserStored(res.user);
        if (typeof window !== "undefined") {
          localStorage.removeItem("fairshare_is_guest");
        }
      }
      router.push(postAuthPath());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-16 pb-8">
      <section id="get-started" className="md-frame md-frame-raised overflow-hidden">
        <div className="grid lg:grid-cols-2 gap-0">
          <div className="md-band px-6 sm:px-10 py-8 sm:py-10 flex flex-col justify-center">
            <p className="text-sm font-bold opacity-90 mb-2">Splitwise alternative · India-ready · INR default</p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] md-display leading-[1.08]">
              Split the bill. Keep the friendship.
            </h1>
            <p className="mt-4 text-sm sm:text-base max-w-xl opacity-90 leading-relaxed">
              Fairshare tracks group and friend expenses, simplifies who owes whom, and settles with UPI —
              on the web or in our iOS and Android apps. Use guest mode locally or sync with a free account
              or self-hosted API.
            </p>
            <p className="mt-3 text-[11px] font-semibold opacity-85 flex items-center gap-1.5 flex-wrap">
              <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>iOS · Android</span>
              <span className="opacity-70">— open-source Expo app; dev with</span>
              <code className="font-mono text-[10px] px-1 py-0.5 rounded bg-black/10">task mobile:dev</code>
            </p>
            <div className="mt-6">
              <button type="button" onClick={handleGuest} className="md-btn-primary md-btn-raised w-fit">
                <span className="md-btn-icon-chip">
                  <UserRound className="h-4 w-4" strokeWidth={2} aria-hidden />
                </span>
                Try guest mode
              </button>
            </div>
            <ul className="mt-8 space-y-2.5 hidden sm:block">
              {PERKS.slice(0, 3).map((p) => (
                <li key={p} className="flex gap-2.5 text-xs font-semibold opacity-95">
                  <Check className="h-4 w-4 shrink-0 text-[var(--md-green-fg)]" strokeWidth={3} />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="px-6 sm:px-10 py-10 lg:py-14 bg-[var(--md-surface)] border-t lg:border-t-0 lg:border-l border-[var(--md-border)] flex items-center">
            <LandingProductPreview />
          </div>
        </div>

        <div className="p-6 sm:p-10 grid lg:grid-cols-2 gap-10 border-t border-[var(--md-border)]">
          <ul className="space-y-3 lg:hidden">
            {PERKS.map((p) => (
              <li key={p} className="flex gap-3 text-sm font-semibold">
                <span className="md-perk-check">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                </span>
                {p}
              </li>
            ))}
          </ul>
          <ul className="space-y-3 hidden lg:block">
            {PERKS.map((p) => (
              <li key={p} className="flex gap-3 text-sm font-semibold">
                <span className="md-perk-check">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                </span>
                {p}
              </li>
            ))}
          </ul>

          <div className="md-card-raised p-6 sm:p-7 lg:col-start-2 lg:row-start-1 lg:row-span-2">
            <div className="flex rounded-xl overflow-hidden border-2 border-[var(--md-border)] mb-5">
              <button
                type="button"
                onClick={() => {
                  setIsLogin(true);
                  setError(null);
                }}
                className={`md-auth-tab ${isLogin ? "md-auth-tab--active" : "md-auth-tab--inactive"}`}
              >
                <span
                  className={`md-auth-tab-chip ${isLogin ? "md-auth-tab-chip--active" : "md-auth-tab-chip--inactive"}`}
                >
                  <LogIn className="h-4 w-4" strokeWidth={2} aria-hidden />
                </span>
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLogin(false);
                  setError(null);
                }}
                className={`md-auth-tab ${!isLogin ? "md-auth-tab--active" : "md-auth-tab--inactive"}`}
              >
                <span
                  className={`md-auth-tab-chip ${!isLogin ? "md-auth-tab-chip--active" : "md-auth-tab-chip--inactive"}`}
                >
                  <UserPlus className="h-4 w-4" strokeWidth={2} aria-hidden />
                </span>
                Register
              </button>
            </div>

            {error && (
              <p className="mb-4 text-sm font-medium text-[var(--md-danger)] rounded-lg border border-[var(--md-danger)]/30 bg-[var(--md-amber-soft)] px-3 py-2">
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div>
                  <label className="md-label" htmlFor="username">
                    Username
                  </label>
                  <input
                    id="username"
                    className="md-input font-mono text-sm"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="letters, numbers, underscore"
                    required={!isLogin}
                    minLength={3}
                    maxLength={32}
                  />
                </div>
              )}
              {!isLogin && (
                <div>
                  <label className="md-label" htmlFor="name">
                    Your name
                  </label>
                  <input
                    id="name"
                    className="md-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required={!isLogin}
                  />
                </div>
              )}
              <div>
                <label className="md-label" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  className="md-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="md-label" htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  className="md-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                />
                {!isLogin && (
                  <p className="text-[11px] text-[var(--md-muted)] mt-1">{PASSWORD_REQUIREMENTS_HINT}</p>
                )}
              </div>
              {!isLogin && isGuestMode() && (
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mergeGuestData}
                    onChange={(e) => setMergeGuestData(e.target.checked)}
                    className="rounded text-[var(--md-green)]"
                  />
                  Import my guest-mode data into this account
                </label>
              )}
              {!isLogin && (
                <div>
                  <label className="md-label" htmlFor="upi">
                    UPI ID (optional)
                  </label>
                  <input
                    id="upi"
                    className="md-input"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="name@upi"
                  />
                  <p className="text-[11px] text-[var(--md-muted)] mt-1">
                    Recommended in India for QR / UPI settle-up.
                  </p>
                </div>
              )}
              <button type="submit" disabled={loading} className="md-btn-primary md-btn-raised w-full">
                {!loading && isLogin ? (
                  <span className="md-btn-icon-chip">
                    <LogIn className="h-4 w-4" strokeWidth={2} aria-hidden />
                  </span>
                ) : null}
                {!loading && !isLogin ? (
                  <span className="md-btn-icon-chip">
                    <UserPlus className="h-4 w-4" strokeWidth={2} aria-hidden />
                  </span>
                ) : null}
                {loading ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
              </button>
            </form>
            <button type="button" onClick={handleGuest} className="md-btn-secondary md-btn-raised w-full mt-3">
              <span className={GUEST_CTA_ICON_CHIP_FORM}>
                <UserRound className="h-4 w-4" strokeWidth={2} aria-hidden />
              </span>
              Continue as guest
            </button>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="space-y-6">
        <div className="md-section-lead md-section-lead--center">
          <span className="md-section-rule" aria-hidden />
          <h2 className="text-2xl md-display">How it works</h2>
          <p className="text-sm text-[var(--md-muted)] mt-2 font-medium">
            Three steps from dinner to done — web, iOS, Android, or guest mode.
          </p>
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          {HOW_IT_WORKS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="md-card-raised p-5 text-center sm:text-left">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--md-green-soft)] text-[var(--md-green)] mb-3">
                <Icon className="h-5 w-5" strokeWidth={2} />
              </span>
              <h3 className="font-bold text-sm">{title}</h3>
              <p className="text-xs text-[var(--md-muted)] mt-2 leading-relaxed font-medium">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="simplified-debts" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="md-section-lead max-w-xl">
          <span className="md-section-rule" aria-hidden />
          <h2 className="text-2xl md-display">Fewer payments, same fairness</h2>
          <p className="text-sm text-[var(--md-muted)] mt-2 font-medium">
            We net everyone&apos;s shares so you send one UPI instead of chasing three people.
          </p>
        </div>
          <div className="flex gap-2 text-[10px] font-bold uppercase tracking-wider">
            <span className="md-card-raised px-2 py-1 rounded-md text-[10px]">₹ INR</span>
            <span className="md-card-raised px-2 py-1 rounded-md text-[10px]">$ USD</span>
            <span className="md-card-raised px-2 py-1 rounded-md text-[10px]">+ more</span>
          </div>
        </div>
        <LandingDebtFlowSvg />
      </section>

      <section id="guest-vs-account" className="space-y-4">
        <div className="md-section-lead">
          <span className="md-section-rule" aria-hidden />
          <h2 className="text-2xl md-display">Guest mode vs free account</h2>
          <p className="text-sm text-[var(--md-muted)] mt-2 max-w-2xl font-medium">
            Try splits on your device with no sign-in, or create a free account for sync, UPI QR, analytics, and
            friend balances. First app load needs network; guest data stays in your browser until you export or
            register.
          </p>
        </div>
        <div className="md-frame md-frame-raised overflow-hidden">
          <div className="grid grid-cols-12 md-band text-xs font-bold uppercase tracking-wider px-4 py-3 gap-1">
            <span className="col-span-5 sm:col-span-6 flex items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--md-green-soft)] text-[var(--md-green)]">
                <Layers className="h-4 w-4" strokeWidth={2} aria-hidden />
              </span>
              Feature
            </span>
            <span className="col-span-3 text-center opacity-90 flex items-center justify-center gap-1.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--md-green-soft)] text-[var(--md-green)]">
                <HardDriveDownload className="h-4 w-4" strokeWidth={2} aria-hidden />
              </span>
              Guest
            </span>
            <span className="col-span-4 sm:col-span-3 text-center flex items-center justify-center gap-1.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--md-green-soft)] text-[var(--md-green)]">
                <Cloud className="h-4 w-4" strokeWidth={2} aria-hidden />
              </span>
              Account
            </span>
          </div>
          <div className="divide-y divide-[var(--md-border)]">
            {GUEST_ACCOUNT_ROWS.map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.label} className="grid grid-cols-12 gap-2 px-4 py-4 text-sm items-center">
                  <span className="col-span-5 sm:col-span-6 font-bold flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--md-green-soft)] text-[var(--md-green)]">
                      <Icon className="h-4 w-4" strokeWidth={2} aria-hidden />
                    </span>
                    <span className="truncate sm:whitespace-normal">{row.label}</span>
                  </span>
                  <span className="col-span-3">
                    <CompareCell value={row.guest} />
                  </span>
                  <span className="col-span-4 sm:col-span-3">
                    <CompareCell value={row.account} positive />
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        <p className="text-[11px] text-[var(--md-muted)] font-medium">
          Matches <code className="text-[11px]">docs/GUEST-MODE.md</code> in the repo.
        </p>
      </section>

      <section id="compare" className="space-y-4">
        <div className="md-section-lead">
          <span className="md-section-rule" aria-hidden />
          <h2 className="text-2xl md-display">Why switch from Splitwise?</h2>
        </div>
        <div className="md-frame md-frame-raised overflow-hidden">
          <div className="grid grid-cols-12 md-band text-xs font-bold uppercase tracking-wider px-4 py-3 gap-1">
            <span className="col-span-5 sm:col-span-6 flex items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--md-green-soft)] text-[var(--md-green)]">
                <Layers className="h-4 w-4" strokeWidth={2} aria-hidden />
              </span>
              Feature
            </span>
            <span className="col-span-3 text-center opacity-80 flex items-center justify-center gap-1.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--md-green-soft)] text-[var(--md-green)]">
                <Ban className="h-4 w-4" strokeWidth={2} aria-hidden />
              </span>
              Splitwise
            </span>
            <span className="col-span-4 sm:col-span-3 text-center flex items-center justify-center gap-1.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--md-green-soft)] text-[var(--md-green)]">
                <Check className="h-4 w-4" strokeWidth={2} aria-hidden />
              </span>
              Fairshare
            </span>
          </div>
          <div className="divide-y divide-[var(--md-border)]">
            {COMPARE_ROWS.map((row) => {
              const Icon = row.icon;
              return (
              <div key={row.label} className="grid grid-cols-12 gap-2 px-4 py-4 text-sm items-center">
                <span className="col-span-5 sm:col-span-6 font-bold flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--md-green-soft)] text-[var(--md-green)]">
                    <Icon className="h-4 w-4" strokeWidth={2} aria-hidden />
                  </span>
                  <span className="truncate sm:whitespace-normal">{row.label}</span>
                </span>
                <span className="col-span-3 text-center text-[var(--md-muted)] text-xs">{row.splitwise}</span>
                <span className="col-span-4 sm:col-span-3 text-center font-bold text-[var(--md-green)] text-xs flex items-center justify-center gap-1">
                  <Check className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
                  {row.fairshare}
                </span>
              </div>
            );
            })}
          </div>
        </div>
      </section>

      <section id="security-privacy" className="space-y-6">
        <div className="md-section-lead">
          <span className="md-section-rule" aria-hidden />
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-green-soft)] text-[var(--md-green)] mb-2">
            <ShieldCheck className="h-4 w-4" />
            <span>Privacy &amp; Data Security Assurances</span>
          </div>
          <h2 className="text-2xl md-display">Your financial records belong exclusively to you</h2>
          <p className="text-sm text-[var(--md-muted)] mt-2 max-w-2xl font-medium">
            Fairshare is engineered around unconditional confidentiality. We do not use your data for any other purpose, nor do we share it with anyone at all.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {SECURITY_ASSURANCES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="md-card-raised p-6 flex flex-col justify-between">
                <div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--md-green-soft)] text-[var(--md-green)] mb-3">
                    <Icon className="h-5 w-5" strokeWidth={2} />
                  </span>
                  <h3 className="font-bold text-sm text-[var(--md-ink)]">{item.title}</h3>
                  <p className="text-xs font-bold text-[var(--md-green)] mt-1">{item.formalCovenant}</p>
                  <p className="text-xs text-[var(--md-muted)] mt-2 leading-relaxed font-medium">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Formal Privacy Covenant Banner */}
        <div className="md-frame md-frame-raised p-6 sm:p-7 bg-[var(--md-surface)] border-l-4 border-l-[var(--md-green)] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h3 className="text-sm font-bold flex items-center gap-2 text-[var(--md-ink)]">
              <Lock className="h-4 w-4 text-[var(--md-green)]" />
              Formal Privacy Policy &amp; Security Charter
            </h3>
            <p className="text-xs text-[var(--md-muted)] leading-relaxed font-medium">
              We pledge legally formal assurances of non-disclosure and strict purpose binding across web, mobile (iOS &amp; Android), and self-hosted deployments.
            </p>
          </div>
          <Link
            href="/privacy"
            className="md-btn-primary md-btn-raised text-xs font-bold shrink-0 self-start md:self-center"
          >
            <span>Read full privacy policy</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* FlightDeck-style Footer */}
      <footer className="relative z-10 max-w-6xl mx-auto mt-20 sm:mt-24 pt-10 pb-14 border-t border-[var(--md-border)] flex flex-col sm:flex-row items-center justify-between gap-6 flex-wrap">
        <Link href="#get-started" className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
          <FairshareLogo
            size="sm"
            showWordmark={false}
            boxClassName="bg-[var(--md-green)] text-white shadow-sm"
          />
          <span className="text-[15px] font-bold text-[var(--md-ink)] tracking-tight">Fairshare</span>
        </Link>

        <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-7 text-sm font-medium">
          <a href="#how-it-works" className="text-[var(--md-muted)] hover:text-[var(--md-ink)] transition-colors">
            Features
          </a>
          <a href="#get-started" className="text-[var(--md-muted)] hover:text-[var(--md-ink)] transition-colors">
            Get started
          </a>
          <a href="#simplified-debts" className="text-[var(--md-muted)] hover:text-[var(--md-ink)] transition-colors">
            Debts
          </a>
          <a href="#compare" className="text-[var(--md-muted)] hover:text-[var(--md-ink)] transition-colors">
            vs Splitwise
          </a>
          <a href="#security-privacy" className="text-[var(--md-muted)] hover:text-[var(--md-ink)] transition-colors">
            Security
          </a>
          <Link href="/privacy" className="text-[var(--md-muted)] hover:text-[var(--md-ink)] transition-colors">
            Privacy
          </Link>
        </div>

        <div className="font-mono text-[11.5px] text-[var(--md-muted)] tracking-wide">
          MIT · Web · iOS · Android
        </div>
      </footer>
    </div>
  );
}
