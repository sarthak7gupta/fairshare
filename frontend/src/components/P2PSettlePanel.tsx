"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ExternalLink, Check, Copy, MessageCircle } from "lucide-react";
import { formatMoney } from "@/lib/currency";
import { getUserPaymentLinks, buildWhatsAppPaymentReminderUrl } from "@/lib/p2pPayments";

interface Props {
  recipient: {
    id?: string;
    name: string;
    upi_id?: string | null;
    venmo_handle?: string | null;
    cashapp_tag?: string | null;
    paypal_me?: string | null;
    revolut_tag?: string | null;
  };
  amount: number;
  currency?: string;
  groupName?: string;
  onRecordSettlement?: () => void;
}

export function P2PSettlePanel({
  recipient,
  amount,
  currency = "INR",
  groupName,
  onRecordSettlement,
}: Props) {
  const [copied, setCopied] = useState(false);
  const links = getUserPaymentLinks(recipient, amount, currency, `Fairshare: ${groupName || "Settlement"}`);

  // Determine QR code value
  let qrPayload = "";
  let qrLabel = "";
  if (currency === "INR" && links.upi?.url) {
    qrPayload = links.upi.url;
    qrLabel = "Scan with any UPI app (GPay, PhonePe, Paytm)";
  } else if (links.paypal?.webUrl) {
    qrPayload = links.paypal.webUrl;
    qrLabel = "Scan to pay via PayPal";
  } else if (links.cashapp?.webUrl) {
    qrPayload = links.cashapp.webUrl;
    qrLabel = "Scan to pay via Cash App";
  } else if (links.venmo?.webUrl) {
    qrPayload = links.venmo.webUrl;
    qrLabel = "Scan to pay via Venmo";
  }

  // Web pay URL for sharing
  const origin = typeof window !== "undefined" ? window.location.origin : "https://fairshare.app";
  const payParams = new URLSearchParams({
    to: recipient.name,
    amount: amount.toFixed(2),
    currency: currency.toUpperCase(),
  });
  if (recipient.upi_id) payParams.set("upi", recipient.upi_id);
  if (recipient.venmo_handle) payParams.set("venmo", recipient.venmo_handle);
  if (recipient.cashapp_tag) payParams.set("cashapp", recipient.cashapp_tag);
  if (recipient.paypal_me) payParams.set("paypal", recipient.paypal_me);
  if (recipient.revolut_tag) payParams.set("revolut", recipient.revolut_tag);
  const webPayUrl = `${origin}/pay?${payParams.toString()}`;

  const whatsappReminderUrl = buildWhatsAppPaymentReminderUrl(
    recipient.name,
    "Fairshare Friend",
    amount,
    currency,
    groupName,
    webPayUrl
  );

  const handleCopyLink = () => {
    navigator.clipboard.writeText(webPayUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const hasAnyPaymentMethod = Boolean(
    links.upi || links.venmo || links.cashapp || links.paypal || links.revolut
  );

  return (
    <div className="rounded-xl border border-[var(--md-border)] bg-[var(--md-surface)] p-4 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-black uppercase tracking-wider text-[var(--md-muted)]">
          Payment Options
        </span>
        <span className="font-mono text-sm font-bold text-[var(--md-green)]">
          {formatMoney(amount, currency)}
        </span>
      </div>

      {qrPayload && (
        <div className="flex flex-col items-center justify-center p-3 bg-white rounded-xl shadow-inner border border-slate-200">
          <QRCodeSVG value={qrPayload} size={150} level="M" />
          <p className="text-[11px] font-medium text-slate-600 mt-2 text-center">{qrLabel}</p>
        </div>
      )}

      {/* 1-Tap App Payment Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {links.upi && (
          <a
            href={links.upi.url}
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
          >
            <span>Open UPI App</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}

        {links.venmo && (
          <a
            href={links.venmo.appUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold rounded-lg bg-[#008CFF] hover:bg-[#0070cc] text-white transition-colors"
          >
            <span>Pay on Venmo</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}

        {links.cashapp && (
          <a
            href={links.cashapp.webUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold rounded-lg bg-[#00D632] hover:bg-[#00b028] text-white transition-colors"
          >
            <span>Pay on Cash App</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}

        {links.paypal && (
          <a
            href={links.paypal.webUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold rounded-lg bg-[#003087] hover:bg-[#002060] text-white transition-colors"
          >
            <span>Pay via PayPal</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}

        {links.revolut && (
          <a
            href={links.revolut.webUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold rounded-lg bg-[#191C1F] hover:bg-[#2b3035] text-white transition-colors"
          >
            <span>Pay via Revolut</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      {!hasAnyPaymentMethod && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          No payment handles (UPI, Venmo, Cash App, PayPal) configured for {recipient.name}. You can still share a payment reminder.
        </p>
      )}

      {/* WhatsApp Reminder & Share Actions */}
      <div className="pt-2 border-t border-[var(--md-border)] flex flex-col sm:flex-row gap-2">
        <a
          href={whatsappReminderUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 hover:bg-emerald-100 transition-colors"
        >
          <MessageCircle className="w-4 h-4 text-emerald-600" />
          <span>Send WhatsApp Reminder</span>
        </a>

        <button
          type="button"
          onClick={handleCopyLink}
          className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--md-border)] hover:bg-[var(--md-surface-subtle)] transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? "Copied Pay Link" : "Copy Pay Link"}</span>
        </button>
      </div>

      {onRecordSettlement && (
        <button
          type="button"
          onClick={onRecordSettlement}
          className="w-full mt-2 py-2 text-xs font-bold rounded-lg bg-[var(--md-primary)] text-white hover:opacity-90 transition-opacity"
        >
          Mark as Settled in Fairshare
        </button>
      )}
    </div>
  );
}
