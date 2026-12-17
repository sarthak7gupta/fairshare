import { describe, it, expect } from "vitest";
import {
  buildUpiLink,
  buildVenmoLinks,
  buildCashAppLinks,
  buildPayPalLinks,
  buildRevolutLinks,
  getUserPaymentLinks,
  buildWhatsAppPaymentReminderUrl,
} from "./p2pPayments";

describe("p2pPayments helpers", () => {
  it("builds valid UPI link", () => {
    const link = buildUpiLink("user@okaxis", "Alex", 150.5, "INR", "Dinner");
    expect(link).toContain("upi://pay?");
    expect(link).toContain("pa=user%40okaxis");
    expect(link).toContain("am=150.50");
  });

  it("builds Venmo links correctly", () => {
    const res = buildVenmoLinks("@alex_v", 45, "Tacos");
    expect(res).not.toBeNull();
    expect(res?.handle).toBe("alex_v");
    expect(res?.appUrl).toContain("venmo://paycharge?");
    expect(res?.appUrl).toContain("recipients=alex_v");
    expect(res?.appUrl).toContain("amount=45.00");
  });

  it("builds Cash App links correctly", () => {
    const res = buildCashAppLinks("$alexcash", 25);
    expect(res).not.toBeNull();
    expect(res?.tag).toBe("alexcash");
    expect(res?.appUrl).toBe("https://cash.app/$alexcash/25.00");
  });

  it("builds PayPal links correctly", () => {
    const res = buildPayPalLinks("paypal.me/alexpay", 30, "USD");
    expect(res).not.toBeNull();
    expect(res?.handle).toBe("alexpay");
    expect(res?.appUrl).toBe("https://paypal.me/alexpay/30.00USD");
  });

  it("builds Revolut links correctly", () => {
    const res = buildRevolutLinks("@alexrev", 20);
    expect(res).not.toBeNull();
    expect(res?.tag).toBe("alexrev");
    expect(res?.appUrl).toBe("https://revolut.me/alexrev/20.00");
  });

  it("aggregates user payment links", () => {
    const user = {
      name: "Sam",
      upi_id: "sam@upi",
      venmo_handle: "@samv",
      cashapp_tag: "$samc",
      paypal_me: "paypal.me/samp",
      revolut_tag: "@samr",
    };
    const links = getUserPaymentLinks(user, 100, "INR");
    expect(links.upi).toBeDefined();
    expect(links.venmo).toBeDefined();
    expect(links.cashapp).toBeDefined();
    expect(links.paypal).toBeDefined();
    expect(links.revolut).toBeDefined();
  });

  it("builds WhatsApp settlement reminder URL", () => {
    const waUrl = buildWhatsAppPaymentReminderUrl(
      "Bob",
      "Alice",
      500,
      "INR",
      "Trip",
      "https://fairshare.app/pay?to=Alice&amount=500"
    );
    expect(waUrl).toContain("https://wa.me/?text=");
    expect(waUrl).toContain("Bob");
    expect(waUrl).toContain("500.00");
  });
});
