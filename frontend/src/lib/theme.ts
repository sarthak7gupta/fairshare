export const THEME_STORAGE_KEY = "fairshare_theme";

export type ThemeMode = "light" | "dark";

export function readThemeMode(): ThemeMode {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === "dark") return "dark";
  return "light";
}

export function writeThemeMode(mode: ThemeMode) {
  localStorage.setItem(THEME_STORAGE_KEY, mode);
  window.dispatchEvent(new Event("fairshare-theme-changed"));
}
