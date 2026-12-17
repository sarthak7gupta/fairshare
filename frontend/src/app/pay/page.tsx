"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { ExternalLink, Check, Copy, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { formatMoney } from "@/lib/currency";
import { buildUpiLink, buildVenmoLinks, buildCashAppLinks, buildPayPalLinks, buildRevolutLinks } from "@/lib/p2pPayments";
import { FairshareLogo } from "@/components/FairshareLogo";

function PayContent() {
  const params = useSearchParams();
  const toName = params.get("to") || "Fairshare User";
  const amountStr = params.get("amount") || "0";
  const amount = parseFloat(amountStr) || 0;
  const currency = (params.get("currency") || "INR").toUpperCase();

  const upiId = params.get("upi");
  const venmo = params.get("venmo");
  const cashapp = params.get("cashapp");
  const paypal = params.get("paypal");
  const revolut = params.get("revolut");

  const [copied, setCopied] = useState(false);

  // Build links
  const upiLink = upiId ? buildUpiLink(upiId, toName, amount, currency) : null;
  const venmoObj = venmo ? buildVenmoLinks(venmo, amount) : null;
  const cashappObj = cashapp ? buildCashAppLinks(cashapp, amount) : null;
  const paypalObj = paypal ? buildPayPalLinks(paypal, amount, currency) : null;
  const revolutObj = revolut ? buildRevolutLinks(revolut, amount) : null;

  let qrValue = "";
  let qrLabel = "";
  if (currency === "INR" && upiLink) {
    qrValue = upiLink;
    qrLabel = "Scan with any UPI app (GPay, PhonePe, Paytm, BHIM)";
  } else if (paypalObj?.webUrl) {
    qrValue = paypalObj.webUrl;
    qrLabel = "Scan to pay with PayPal";
  } else if (cashappObj?.webUrl) {
    qrValue = cashappObj.webUrl;
    qrLabel = "Scan to pay with Cash App";
  } else if (venmoObj?.webUrl) {
    qrValue = venmoObj.webUrl;
    qrLabel = "Scan to pay with Venmo";
  }

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--md-bg)] flex flex-col justify-between p-4 sm:p-6">
      <div className="max-w-md w-full mx-auto space-y-6">
        <header className="flex items-center justify-between pt-2">
          <Link href="/dashboard" className="flex items-center gap-2 text-sm text-[var(--md-muted)] hover:text-slate-800 dark:hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            <span>Fairshare</span>
          </Link>
          <FairshareLogo size="sm" />
        </header>

        <main className="md-card-raised p-6 space-y-6 text-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--md-muted)]">
              Payment Request
            </span>
            <h1 className="text-2xl font-black mt-1 text-slate-900 dark:text-white">
              Pay {toName}
            </h1>
            <div className="mt-3 inline-block px-4 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
              <span className="text-3xl font-extrabold font-mono tracking-tight">
                {formatMoney(amount, currency)}
              </span>
            </div>
          </div>

          {qrValue && (
            <div className="flex flex-col items-center justify-center p-4 bg-white rounded-2xl border border-slate-200 shadow-inner max-w-xs mx-auto">
              <QRCodeSVG value={qrValue} size={180} level="M" />
              <p className="text-xs font-medium text-slate-600 mt-3">{qrLabel}</p>
            </div>
          )}

          {/* Quick Pay Action Buttons */}
          <div className="space-y-2.5 text-left">
            <p className="text-xs font-bold text-[var(--md-muted)] uppercase tracking-wider">
              Pay directly from app
            </p>

            {upiLink && (
              <a
                href={upiLink}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors shadow-sm"
              >
                <span>Pay via UPI (GPay / PhonePe / Paytm)</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            {venmoObj && (
              <a
                href={venmoObj.appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#008CFF] hover:bg-[#0070cc] text-white font-bold text-sm transition-colors shadow-sm"
              >
                <span>Pay with Venmo (@{venmoObj.handle})</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            {cashappObj && (
              <a
                href={cashappObj.webUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#00D632] hover:bg-[#00b028] text-white font-bold text-sm transition-colors shadow-sm"
              >
                <span>Pay with Cash App (${cashappObj.tag})</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            {paypalObj && (
              <a
                href={paypalObj.webUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#003087] hover:bg-[#002060] text-white font-bold text-sm transition-colors shadow-sm"
              >
                <span>Pay with PayPal</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            {revolutObj && (
              <a
                href={revolutObj.webUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#191C1F] hover:bg-[#2b3035] text-white font-bold text-sm transition-colors shadow-sm"
              >
                <span>Pay with Revolut</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            {!upiLink && !venmoObj && !cashappObj && !paypalObj && !revolutObj && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs">
                No payment handles provided for {toName}. Please settle manually.
              </div>
            )}
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[var(--md-border)] text-xs font-semibold hover:bg-[var(--md-surface-subtle)] transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? "Link Copied to Clipboard" : "Copy Payment Page Link"}</span>
            </button>
          </div>
        </main>
      </div>

      <footer className="text-center text-xs text-[var(--md-muted)] py-4">
        Fairshare — Split expenses fairly without hassle.
      </footer>
    </div>
  );
}

export default function PayPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading payment options...</div>}>
      <PayContent />
    </Suspense>
  );
}
