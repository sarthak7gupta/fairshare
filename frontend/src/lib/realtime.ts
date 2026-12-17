const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export function subscribeToChannel(
  channel: string,
  onEvent: (event: { type: string; data: any; channel: string }) => void
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const url = `${API_BASE}/realtime/events?channel=${encodeURIComponent(channel)}`;
  let eventSource: EventSource | null = null;
  let active = true;

  try {
    eventSource = new EventSource(url);

    eventSource.addEventListener("message", (e) => {
      if (!active) return;
      try {
        const parsed = JSON.parse(e.data);
        onEvent(parsed);
      } catch (err) {
        console.warn("Failed to parse realtime event:", err);
      }
    });

    eventSource.onerror = () => {
      // EventSource handles automatic reconnect
    };
  } catch (err) {
    console.warn("Failed to connect EventSource:", err);
  }

  return () => {
    active = false;
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
  };
}
