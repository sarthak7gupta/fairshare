const KEY = "fairshare_low_data";

export function isLowDataMode(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(KEY) === "true";
}

export function setLowDataMode(on: boolean): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, on ? "true" : "false");
  window.dispatchEvent(new CustomEvent("fairshare-low-data-changed"));
}
