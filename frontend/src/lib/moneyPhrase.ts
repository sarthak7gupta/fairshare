import { formatMoney } from "./currency";
import type { Language } from "./i18n";

function joinNatural(parts: string[]): string {
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** Localized net-balance line (money amounts use Indian grouping for INR). */
export function netBalancePhrase(
  byCurrency: Record<string, number>,
  lang: Language = "en",
  defaultCurrency = "INR",
): { text: string; className: string } {
  const entries = Object.entries(byCurrency).filter(([, n]) => Math.abs(n) >= 0.005);
  if (entries.length === 0) {
    const settled =
      lang === "hi"
        ? "सब चुकता"
        : lang === "ta"
          ? "அனைத்தும் சமம்"
          : lang === "te"
            ? "అన్నీ సెట్టల్"
            : "settled up";
    return { text: settled, className: "text-[var(--md-muted)]" };
  }

  const fmt = (cur: string, amount: number) => formatMoney(Math.abs(amount), cur || defaultCurrency);

  if (entries.length === 1) {
    const [cur, balance] = entries[0];
    const money = fmt(cur, balance);
    if (balance > 0.005) {
      const text =
        lang === "hi"
          ? `आपको मिलना है ${money}`
          : lang === "ta"
            ? `உங்களுக்கு கிடைக்கும் ${money}`
            : lang === "te"
              ? `మీకు రావాలి ${money}`
              : `you are owed ${money}`;
      return { text, className: "text-[var(--md-green)]" };
    }
    const text =
      lang === "hi"
        ? `आपको देना है ${money}`
        : lang === "ta"
          ? `நீங்கள் செலுத்த வேண்டும் ${money}`
          : lang === "te"
            ? `మీరు చెల్లించాలి ${money}`
            : `you owe ${money}`;
    return { text, className: "text-[var(--md-crimson,#e11d48)]" };
  }

  const oweParts: string[] = [];
  const owedParts: string[] = [];
  for (const [cur, net] of entries) {
    const chunk = fmt(cur, net);
    if (net < 0) oweParts.push(chunk);
    else owedParts.push(chunk);
  }

  const segments: string[] = [];
  if (oweParts.length) {
    segments.push(
      lang === "hi"
        ? `आपको देना है ${joinNatural(oweParts)}`
        : `you owe ${joinNatural(oweParts)}`,
    );
  }
  if (owedParts.length) {
    segments.push(
      lang === "hi"
        ? `आपको मिलना है ${joinNatural(owedParts)}`
        : `you are owed ${joinNatural(owedParts)}`,
    );
  }

  const hasOwe = oweParts.length > 0;
  const hasOwed = owedParts.length > 0;
  let className = "text-[var(--md-muted)]";
  if (hasOwe && !hasOwed) className = "text-[var(--md-crimson,#e11d48)]";
  else if (hasOwed && !hasOwe) className = "text-[var(--md-green)]";
  else className = "text-[var(--md-ink)]";

  return { text: segments.join("; "), className };
}

export function youPayPhrase(
  payeeName: string,
  amountInr: number,
  lang: Language = "en",
): string {
  const money = formatMoney(amountInr, "INR");
  if (lang === "hi") return `आप ${payeeName} को ${money} देंगे`;
  return `You pay ${payeeName} ${money}`;
}
