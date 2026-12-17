export function generateUpiLink(
  upiId: string,
  payeeName: string,
  amount: number,
  note: string,
): string {
  const rounded = Math.round(amount * 100) / 100;
  if (rounded < 1) {
    throw new Error("UPI minimum amount is ₹1");
  }
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.slice(0, 50),
    am: rounded.toFixed(2),
    cu: "INR",
    tn: note.slice(0, 80),
  });
  return `upi://pay?${params.toString()}`;
}

export function sanitizeUpiAmount(amount: number): number {
  const rounded = Math.round(amount * 100) / 100;
  return rounded < 1 ? 1 : rounded;
}
