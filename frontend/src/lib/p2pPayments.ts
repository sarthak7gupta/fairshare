export interface PaymentLinks {
  upi?: { id: string; url: string };
  venmo?: { handle: string; appUrl: string; webUrl: string };
  cashapp?: { tag: string; appUrl: string; webUrl: string };
  paypal?: { handle: string; appUrl: string; webUrl: string };
  revolut?: { tag: string; appUrl: string; webUrl: string };
}

export function cleanHandle(handle?: string | null, prefix = ''): string | null {
  if (!handle) return null;
  let val = handle.trim();
  if (prefix && val.startsWith(prefix)) {
    val = val.slice(prefix.length);
  }
  return val.trim() || null;
}

export function buildUpiLink(
  upiId: string,
  payeeName = 'Fairshare Payee',
  amount?: number,
  currency = 'INR',
  note = 'Fairshare settlement'
): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.trim(),
    tn: note.trim(),
    cu: currency.trim().toUpperCase(),
  });
  if (amount && amount > 0) {
    params.set('am', amount.toFixed(2));
  }
  return `upi://pay?${params.toString()}`;
}

export function buildVenmoLinks(handle: string, amount?: number, note = 'Fairshare settlement') {
  const clean = cleanHandle(handle, '@');
  if (!clean) return null;
  const amtStr = amount && amount > 0 ? `&amount=${amount.toFixed(2)}` : '';
  const noteStr = note ? `&note=${encodeURIComponent(note)}` : '';
  return {
    handle: clean,
    appUrl: `venmo://paycharge?txn=pay&recipients=${clean}${amtStr}${noteStr}`,
    webUrl: `https://venmo.com/${clean}`,
  };
}

export function buildCashAppLinks(tag: string, amount?: number) {
  const clean = cleanHandle(tag, '$');
  if (!clean) return null;
  const amtStr = amount && amount > 0 ? `/${amount.toFixed(2)}` : '';
  const url = `https://cash.app/$${clean}${amtStr}`;
  return {
    tag: clean,
    appUrl: url,
    webUrl: url,
  };
}

export function buildPayPalLinks(paypalMe: string, amount?: number, currency = 'USD') {
  let clean = cleanHandle(paypalMe) || '';
  if (clean.startsWith('https://paypal.me/')) clean = clean.replace('https://paypal.me/', '');
  if (clean.startsWith('paypal.me/')) clean = clean.replace('paypal.me/', '');
  clean = clean.replace(/^\/+|\/+$/g, '');
  if (!clean) return null;
  const amtStr = amount && amount > 0 ? `/${amount.toFixed(2)}${currency.toUpperCase()}` : '';
  const url = `https://paypal.me/${clean}${amtStr}`;
  return {
    handle: clean,
    appUrl: url,
    webUrl: url,
  };
}

export function buildRevolutLinks(tag: string, amount?: number) {
  let clean = cleanHandle(tag, '@') || '';
  if (clean.startsWith('https://revolut.me/')) clean = clean.replace('https://revolut.me/', '');
  if (clean.startsWith('revolut.me/')) clean = clean.replace('revolut.me/', '');
  clean = clean.replace(/^\/+|\/+$/g, '');
  if (!clean) return null;
  const amtStr = amount && amount > 0 ? `/${amount.toFixed(2)}` : '';
  const url = `https://revolut.me/${clean}${amtStr}`;
  return {
    tag: clean,
    appUrl: url,
    webUrl: url,
  };
}

export function getUserPaymentLinks(user: any, amount?: number, currency = 'INR', note = 'Fairshare settlement'): PaymentLinks {
  const result: PaymentLinks = {};
  if (user?.upi_id) {
    result.upi = {
      id: user.upi_id,
      url: buildUpiLink(user.upi_id, user.name || 'Friend', amount, currency, note),
    };
  }
  if (user?.venmo_handle) {
    const v = buildVenmoLinks(user.venmo_handle, amount, note);
    if (v) result.venmo = v;
  }
  if (user?.cashapp_tag) {
    const c = buildCashAppLinks(user.cashapp_tag, amount);
    if (c) result.cashapp = c;
  }
  if (user?.paypal_me) {
    const p = buildPayPalLinks(user.paypal_me, amount, currency);
    if (p) result.paypal = p;
  }
  if (user?.revolut_tag) {
    const r = buildRevolutLinks(user.revolut_tag, amount);
    if (r) result.revolut = r;
  }
  return result;
}

export function buildWhatsAppPaymentReminderUrl(
  debtorName: string,
  payeeName: string,
  amount: number,
  currency = 'INR',
  groupName?: string,
  payUrl?: string
): string {
  const groupPart = groupName ? ` for '${groupName}'` : '';
  const lines = [
    `Hi ${debtorName}! Friendly reminder to settle up ${currency} ${amount.toFixed(2)}${groupPart} with ${payeeName}.`,
  ];
  if (payUrl) {
    lines.push(`\n👉 Pay instantly via UPI, Venmo, Cash App or PayPal here:\n${payUrl}`);
  }
  lines.push('\nTracked on Fairshare ⚡');
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}
