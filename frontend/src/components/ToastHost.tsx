"use client";

import { AlertCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { subscribeToast } from "@/lib/toast";

export function ToastHost() {
  const [message, setMessage] = useState<string | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return subscribeToast((msg) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setMessage(msg);
      hideTimer.current = setTimeout(() => setMessage(null), 5000);
    });
  }, []);

  if (!message) return null;

  return (
    <div
      className="fixed bottom-6 left-1/2 z-[200] max-w-md w-[calc(100%-2rem)] -translate-x-1/2 animate-fade-in"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/90 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300 shadow-lg">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>{message}</span>
      </div>
    </div>
  );
}
