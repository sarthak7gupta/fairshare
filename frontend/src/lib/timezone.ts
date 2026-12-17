export const TIMEZONE_STORAGE_KEY = "fairshare_timezone";

export const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
] as const;

export function detectBrowserTimezone(): string {
  if (typeof Intl === "undefined") return "UTC";
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function getSavedTimezone(fallback?: string): string {
  if (typeof window === "undefined") return fallback ?? detectBrowserTimezone();
  return detectBrowserTimezone();
}

export function setSavedTimezone(_tz: string) {
  // Timezone is device-derived only; no manual preference storage.
}

function getCurrentUserStoredTimezone(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("fairshare_user");
    if (!raw) return null;
    const user = JSON.parse(raw) as { timezone?: string };
    return user.timezone ?? null;
  } catch {
    return null;
  }
}

export function syncStoredUserTimezone(timezone: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem("fairshare_user");
    if (!raw) return;
    const user = JSON.parse(raw);
    user.timezone = timezone;
    localStorage.setItem("fairshare_user", JSON.stringify(user));
  } catch {
    // ignore
  }
}
