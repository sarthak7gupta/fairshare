import { jsPDF } from "jspdf";
import { formatMoney } from "./currency";

export function generateTripReportPdf(report: any): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const { group, summary, budget_status, members, categories, simplified_transfers, expenses } = report;
  const currency = group?.currency || "INR";

  let y = 20;

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(16, 185, 129); // emerald-500
  doc.text("Fairshare Trip & Expense Report", 14, y);

  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(30, 41, 59);
  doc.text(group.name, 14, y);

  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  const dateStr = new Date().toLocaleDateString();
  const tripDates = group.trip_start_date
    ? `Trip: ${group.trip_start_date.split("T")[0]} to ${group.trip_end_date ? group.trip_end_date.split("T")[0] : "ongoing"}`
    : `Generated on ${dateStr}`;
  doc.text(tripDates, 14, y);

  y += 10;
  // Summary Boxes
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 55, 20, 3, 3, "FD");
  doc.roundedRect(74, y, 55, 20, 3, 3, "FD");
  doc.roundedRect(134, y, 62, 20, 3, 3, "FD");

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("TOTAL SPENT", 18, y + 6);
  doc.text("TOTAL EXPENSES", 78, y + 6);
  doc.text("MEMBERS", 138, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(formatMoney(summary.total_expenses_amount, currency), 18, y + 14);
  doc.text(String(summary.total_expenses_count), 78, y + 14);
  doc.text(String(members.length), 138, y + 14);

  y += 28;

  // Member Contribution Breakdown Table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Member Balances", 14, y);

  y += 6;
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(100, 116, 139);
  doc.text("MEMBER", 14, y);
  doc.text("TOTAL PAID", 70, y);
  doc.text("SHARE", 110, y);
  doc.text("NET BALANCE", 150, y);

  y += 2;
  doc.setDrawColor(203, 213, 225);
  doc.line(14, y, 196, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  members.forEach((m: any) => {
    doc.setTextColor(30, 41, 59);
    doc.text(m.name, 14, y);
    doc.text(formatMoney(m.total_paid, currency), 70, y);
    doc.text(formatMoney(m.total_share, currency), 110, y);

    if (m.net_balance >= 0) {
      doc.setTextColor(16, 185, 129); // green
      doc.text(`+${formatMoney(m.net_balance, currency)}`, 150, y);
    } else {
      doc.setTextColor(239, 68, 68); // red
      doc.text(formatMoney(m.net_balance, currency), 150, y);
    }
    y += 5.5;
  });

  y += 6;

  // Simplified Debts Settlement Plan
  if (simplified_transfers && simplified_transfers.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("Final Settlement Plan", 14, y);

    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    simplified_transfers.forEach((t: any) => {
      const fromName = members.find((m: any) => m.user_id === t.from_user_id)?.name || "Member";
      const toName = members.find((m: any) => m.user_id === t.to_user_id)?.name || "Member";
      doc.setTextColor(51, 65, 85);
      doc.text(`• ${fromName} pays ${toName} ${formatMoney(t.amount, currency)}`, 16, y);
      y += 5;
    });
    y += 6;
  }

  // Itemized Expenses
  if (y > 230) {
    doc.addPage();
    y = 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Itemized Expense Log", 14, y);

  y += 6;
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(100, 116, 139);
  doc.text("DATE", 14, y);
  doc.text("DESCRIPTION", 40, y);
  doc.text("AMOUNT", 160, y);

  y += 2;
  doc.setDrawColor(203, 213, 225);
  doc.line(14, y, 196, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);

  expenses.slice(0, 35).forEach((e: any) => {
    if (y > 280) {
      doc.addPage();
      y = 20;
    }
    const dStr = e.date ? e.date.split("T")[0] : "";
    doc.text(dStr, 14, y);
    doc.text(e.description.substring(0, 45), 40, y);
    doc.text(formatMoney(e.amount, e.currency || currency), 160, y);
    y += 5;
  });

  const filename = `fairshare-report-${group.name.replace(/\s+/g, "-").toLowerCase()}.pdf`;
  doc.save(filename);
}
