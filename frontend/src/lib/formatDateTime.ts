import { getSavedTimezone } from "@/lib/timezone";

const DATE_OPTS = (tz: string): Intl.DateTimeFormatOptions => ({
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: tz,
});

const TIME_OPTS = (tz: string): Intl.DateTimeFormatOptions => ({
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: tz,
});

/** User-visible date + time — DD/MM/YYYY style via en-IN. */
export function formatDateTime(value: string | Date, timeZone?: string): string {
  const date = value instanceof Date ? value : new Date(value);
  const tz = timeZone || getSavedTimezone();
  const d = date.toLocaleDateString("en-IN", DATE_OPTS(tz));
  const t = date.toLocaleTimeString("en-IN", TIME_OPTS(tz));
  return `${d}, ${t}`;
}

/** Date-only DD/MM/YYYY in user timezone. */
export function formatDate(value: string | Date, timeZone?: string): string {
  const date = value instanceof Date ? value : new Date(value);
  const tz = timeZone || getSavedTimezone();
  return date.toLocaleDateString("en-IN", DATE_OPTS(tz));
}

/** True if timestamp is today in user timezone. */
export function isTodayInUserTz(value: string | Date, timeZone?: string): boolean {
  const tz = timeZone || getSavedTimezone();
  const d = value instanceof Date ? value : new Date(value);
  const today = new Date();
  return (
    d.toLocaleDateString("en-IN", { timeZone: tz }) ===
    today.toLocaleDateString("en-IN", { timeZone: tz })
  );
}
