import "./globals.css";
import type { Metadata } from "next";
import { FairshareShell } from "@/components/FairshareShell";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { marketDayFontClassName } from "@/theme/market-day/fonts";

export const metadata: Metadata = {
  title: "Fairshare — Expense Sharing",
  description: "Group expense sharing with debt simplification and UPI settle-up",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Fairshare" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={{ colorScheme: "light" }}>
      <body className={`${marketDayFontClassName} min-h-screen antialiased`}>
        <FairshareShell>{children}</FairshareShell>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
