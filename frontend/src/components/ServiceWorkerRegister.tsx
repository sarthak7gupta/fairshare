"use client";

import { useEffect } from "react";

/** Registers production service worker for cached shell + guest offline reload. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;
    void navigator.serviceWorker.register("/sw.js").catch(() => {
      /* optional — PWA enhancement */
    });
  }, []);
  return null;
}
