import { formatMoney } from "./currency";

export type AnalyticsExportData = {
  category_breakdown: { category: string; label: string; amount: number }[];
  monthly_spend: { month: string; your_share: number }[];
  your_share_total: number;
  expense_count: number;
  settlements_paid_inr: number;
  settlements_received_inr: number;
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildAnalyticsPrintDocument(
  data: AnalyticsExportData,
  currency: string,
  generatedAt: Date = new Date(),
): string {
  const dateLabel = generatedAt.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const categoryRows = data.category_breakdown
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.label)}</td><td class="num">${escapeHtml(formatMoney(row.amount, currency))}</td></tr>`,
    )
    .join("");

  const monthRows = data.monthly_spend
    .map(
      (m) =>
        `<tr><td>${escapeHtml(m.month)}</td><td class="num">${escapeHtml(formatMoney(m.your_share, currency))}</td></tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Fairshare analytics summary</title>
  <style>
    body { font-family: system-ui, sans-serif; color: #1a2e1f; padding: 24px; max-width: 640px; margin: 0 auto; }
    h1 { font-size: 1.35rem; margin-bottom: 0.25rem; }
    .meta { color: #5c6b60; font-size: 0.85rem; margin-bottom: 1.5rem; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 1.5rem; }
    .card { border: 1px solid #c8dcc8; border-radius: 8px; padding: 12px; }
    .card label { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; color: #5c6b60; }
    .card p { margin: 4px 0 0; font-weight: 700; font-size: 1rem; }
    h2 { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: #5c6b60; margin: 1.25rem 0 0.5rem; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    td { padding: 6px 0; border-bottom: 1px solid #e8f5ef; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <h1>Fairshare — spending summary</h1>
  <p class="meta">Generated ${escapeHtml(dateLabel)} · Last 6 months · Display currency ${escapeHtml(currency)}</p>
  <div class="grid">
    <div class="card"><label>Your share</label><p>${escapeHtml(formatMoney(data.your_share_total, currency))}</p></div>
    <div class="card"><label>Expenses</label><p>${data.expense_count}</p></div>
    <div class="card"><label>Settlements (INR)</label><p>Paid ${escapeHtml(formatMoney(data.settlements_paid_inr, "INR"))}<br/>Received ${escapeHtml(formatMoney(data.settlements_received_inr, "INR"))}</p></div>
  </div>
  <h2>Spend by category</h2>
  <table>${categoryRows || '<tr><td colspan="2">No categorized expenses</td></tr>'}</table>
  <h2>Monthly trend (your share)</h2>
  <table>${monthRows || '<tr><td colspan="2">No data in range</td></tr>'}</table>
  <p class="meta" style="margin-top:2rem">For employer reimbursement, attach group activity CSV exports from each group.</p>
</body>
</html>`;
}

/** Opens print dialog; user can choose Save as PDF. */
export function printAnalyticsSummary(
  data: AnalyticsExportData,
  currency: string,
): void {
  if (typeof window === "undefined") return;
  const html = buildAnalyticsPrintDocument(data, currency);
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) {
    throw new Error("Pop-up blocked. Allow pop-ups to export PDF.");
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.onload = () => {
    win.print();
  };
  setTimeout(() => win.print(), 250);
}

function pdfSafe(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, "?");
}

/** Downloads a simple PDF file (no print dialog). */
export async function downloadAnalyticsPdf(
  data: AnalyticsExportData,
  currency: string,
  generatedAt: Date = new Date(),
): Promise<void> {
  if (typeof window === "undefined") return;
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const left = 48;
  let y = 56;
  const line = 16;

  doc.setFontSize(16);
  doc.text("Fairshare — spending summary", left, y);
  y += line + 4;
  doc.setFontSize(10);
  doc.setTextColor(92, 107, 96);
  doc.text(
    pdfSafe(
      `Generated ${generatedAt.toLocaleString()} · Last 6 months · ${currency}`,
    ),
    left,
    y,
  );
  y += line * 2;
  doc.setTextColor(26, 46, 31);
  doc.setFontSize(11);
  doc.text(`Your share: ${pdfSafe(formatMoney(data.your_share_total, currency))}`, left, y);
  y += line;
  doc.text(`Expenses: ${data.expense_count}`, left, y);
  y += line;
  doc.text(
    `Settlements (INR) paid ${pdfSafe(formatMoney(data.settlements_paid_inr, "INR"))} · received ${pdfSafe(formatMoney(data.settlements_received_inr, "INR"))}`,
    left,
    y,
  );
  y += line * 2;
  doc.setFontSize(10);
  doc.text("Spend by category", left, y);
  y += line;
  for (const row of data.category_breakdown) {
    doc.text(
      `${pdfSafe(row.label)} — ${pdfSafe(formatMoney(row.amount, currency))}`,
      left,
      y,
    );
    y += line;
    if (y > 720) {
      doc.addPage();
      y = 56;
    }
  }
  y += line;
  doc.text("Monthly trend (your share)", left, y);
  y += line;
  for (const m of data.monthly_spend) {
    doc.text(
      `${pdfSafe(m.month)} — ${pdfSafe(formatMoney(m.your_share, currency))}`,
      left,
      y,
    );
    y += line;
    if (y > 720) {
      doc.addPage();
      y = 56;
    }
  }

  const stamp = generatedAt.toISOString().slice(0, 10);
  doc.save(`fairshare-analytics-${stamp}.pdf`);
}
