import { detectBrowserTimezone } from "@/lib/timezone";

export function getClientTimezone(): string {
  return detectBrowserTimezone();
}

/** Timezone is auto-detected per client request via X-Client-Timezone header; not stored in DB. */
export async function pushClientTimezoneToProfile(): Promise<void> {
  // No-op: server uses client request header
}
