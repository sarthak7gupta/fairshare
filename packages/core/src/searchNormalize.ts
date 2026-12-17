/** Loose Romanization for search (voice / Hinglish hints). */
export function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesExpenseSearch(
  description: string,
  notes: string | undefined,
  query: string,
): boolean {
  const q = normalizeForSearch(query);
  if (!q) return true;
  const hay = normalizeForSearch(`${description} ${notes ?? ""}`);
  return hay.includes(q) || q.split(" ").every((w) => w.length < 2 || hay.includes(w));
}

export function matchesActivitySearch(
  activity: {
    summary: string;
    previous_state?: Record<string, unknown>;
    new_state?: Record<string, unknown>;
  },
  query: string,
): boolean {
  const desc =
    (typeof activity.new_state?.description === "string"
      ? activity.new_state.description
      : undefined) ??
    (typeof activity.previous_state?.description === "string"
      ? activity.previous_state.description
      : undefined);
  const notes =
    typeof activity.new_state?.notes === "string" ? activity.new_state.notes : undefined;
  return matchesExpenseSearch(
    [activity.summary, desc].filter(Boolean).join(" "),
    notes,
    query,
  );
}
