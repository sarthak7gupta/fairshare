/**
 * Normalize expense description from form/API payloads.
 * Guards against the literal prefix "undefined" from JS coercion (`undefined + "Team dinner"`),
 * which can show up when tooling fills React controlled inputs incorrectly.
 */
export function normalizeExpenseDescription(raw: unknown): string {
  let s = typeof raw === "string" ? raw : String(raw ?? "");
  s = s.trim();
  if (s.startsWith("undefined") && s.length > "undefined".length) {
    s = s.slice("undefined".length).trimStart();
  }
  return s;
}
