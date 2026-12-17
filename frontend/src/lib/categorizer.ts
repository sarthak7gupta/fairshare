import lexicon from "@/data/category_lexicon.json";
import { CATEGORY_LABELS, CATEGORY_OPTIONS } from "@/lib/categories";

type Entry = { k: string; c: string };

let exactMap: Map<string, string> | null = null;

function loadExact(): Map<string, string> {
  if (exactMap) return exactMap;
  exactMap = new Map();
  for (const row of (lexicon as { entries: Entry[] }).entries) {
    exactMap.set(row.k, row.c);
  }
  return exactMap;
}

function ratio(a: string, b: string): number {
  if (a === b) return 1;
  const longer = a.length > b.length ? a : b;
  const shorter = a.length > b.length ? b : a;
  if (!longer.length) return 1;
  let matches = 0;
  for (let i = 0; i < shorter.length; i++) {
    if (longer.includes(shorter[i])) matches++;
  }
  return matches / longer.length;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s@]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function suggestCategory(description: string, notes?: string): string {
  const text = normalize(`${description} ${notes ?? ""}`);
  if (!text) return "other";

  const exact = loadExact();
  const scores = new Map<string, number>();

  for (const [k, cat] of exact.entries()) {
    if (k.length >= 4 && text.includes(k)) {
      scores.set(cat, (scores.get(cat) ?? 0) + k.length);
    }
  }

  for (const token of text.split(" ")) {
    if (exact.has(token)) {
      const cat = exact.get(token)!;
      scores.set(cat, (scores.get(cat) ?? 0) + 2);
      continue;
    }
    if (token.length < 3) continue;
    for (const [k, cat] of exact.entries()) {
      if (Math.abs(k.length - token.length) > 2) continue;
      if (ratio(token, k) >= 0.84) {
        scores.set(cat, (scores.get(cat) ?? 0) + 1.5);
        break;
      }
    }
  }

  if (scores.size === 0) return "other";
  return [...scores.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

export function categoryLabel(cat: string): string {
  return CATEGORY_LABELS[cat] ?? cat;
}

export { CATEGORY_LABELS, CATEGORY_OPTIONS };
