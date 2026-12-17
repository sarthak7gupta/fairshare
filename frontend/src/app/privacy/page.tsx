import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Lock, ShieldCheck, ShieldAlert, FileText } from "lucide-react";
import { FairshareLogo } from "@/components/FairshareLogo";

export const metadata: Metadata = {
  title: "Privacy Policy & Data Security Charter — Fairshare",
  description:
    "Formal privacy policy and data security assurances for Fairshare. We do not use your data for any other purpose, nor do we share it with anyone at all.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-10 py-6 sm:py-10">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-muted)] hover:text-[var(--md-ink)] transition-colors mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </Link>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-green-soft)] text-[var(--md-green)] mb-3">
          <ShieldCheck className="h-4 w-4" />
          <span>Official Privacy Policy & Data Security Charter</span>
        </div>
        <h1 className="text-3xl sm:text-4xl md-display font-bold">Privacy Policy & Data Protection Assurances</h1>
        <p className="mt-2 text-xs text-[var(--md-muted)]">
          Effective Date: October 2026 · Applicable to Web, Mobile Applications (iOS &amp; Android), and Self-Hosted Distributions
        </p>
      </div>

      {/* Formal Binding Covenant Box */}
      <section className="md-frame md-frame-raised p-6 sm:p-8 bg-[var(--md-surface)] border-l-4 border-l-[var(--md-green)] space-y-3">
        <div className="flex items-center gap-2 text-base font-bold text-[var(--md-green)]">
          <Lock className="h-5 w-5" />
          <span>Our Unconditional Data Guarantee</span>
        </div>
        <p className="text-sm sm:text-base leading-relaxed text-[var(--md-ink)] font-medium">
          Fairshare operates under a strict, non-negotiable data covenant:{" "}
          <strong>
            We do not use your data for any other purpose beyond group expense calculation and settlement, nor do we
            share it with anyone at all under any circumstances.
          </strong>
        </p>
      </section>

      {/* Section 1: Core Purpose Limitation */}
      <section className="space-y-3">
        <h2 className="text-xl md-display font-bold flex items-center gap-2">
          <FileText className="h-5 w-5 text-[var(--md-green)]" />
          1. Exclusive Purpose Limitation
        </h2>
        <div className="md-card-raised p-5 space-y-3 text-sm leading-relaxed text-[var(--md-ink)]">
          <p>
            Fairshare collects and processes data solely for the provision, execution, and verification of group expense
            tracking, algorithmic debt simplification, and peer-to-peer settlement coordination.
          </p>
          <p>
            <strong>We do not use your data for any secondary purpose.</strong> Specifically and without limitation:
          </p>
          <ul className="space-y-2 pl-2">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>No behavioral advertising or profiling:</strong> Your financial inputs, spending categories, and
                peer relationships are never analyzed to serve advertisements, evaluate creditworthiness, or construct
                consumer behavioral profiles.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>No algorithmic monetization or data mining:</strong> We do not conduct automated processing,
                market intelligence mining, or AI model training on your private transaction records.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>No third-party SDK analytics:</strong> Our application contains zero surveillance beacons, zero
                cross-site tracking scripts, and zero advertising SDKs.
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Section 2: Zero Data Sharing */}
      <section className="space-y-3">
        <h2 className="text-xl md-display font-bold flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[var(--md-green)]" />
          2. Absolute Prohibition on Data Sharing and Sale
        </h2>
        <div className="md-card-raised p-5 space-y-3 text-sm leading-relaxed text-[var(--md-ink)]">
          <p>
            <strong>Nor do we share your data with anyone at all.</strong> Fairshare enforces an uncompromising zero-disclosure
            standard across all organizational and technical operations:
          </p>
          <ul className="space-y-2 pl-2">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>Zero Commercial Sale or Licensing:</strong> We do not sell, rent, monetize, lease, or license user
                data, identity records, group details, or ledger entries to any commercial third party, marketing broker,
                or aggregator.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>Zero Affiliate or Partner Transmission:</strong> We do not transmit or expose your personal or
                group financial transactions to corporate affiliates, advertisers, financial institutions, or credit
                bureaus.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>Restricted Group Scope:</strong> Expense records, settlement logs, and participant names are visible
                strictly and exclusively to authenticated members explicitly invited to that particular group.
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Section 3: Information We Collect */}
      <section className="space-y-3">
        <h2 className="text-xl md-display font-bold">3. Categories of Information Processed</h2>
        <div className="md-card-raised p-5 space-y-4 text-sm leading-relaxed text-[var(--md-ink)]">
          <div>
            <h3 className="font-bold text-sm mb-1">A. Guest Mode (Local-First Architecture)</h3>
            <p className="text-xs text-[var(--md-muted)]">
              When utilizing Guest Mode, all group rosters, expense items, and settlements are stored exclusively inside
              your local browser or device sandbox (IndexedDB / localStorage). No records are transmitted to or stored
              on our servers.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-sm mb-1">B. Registered Accounts</h3>
            <p className="text-xs text-[var(--md-muted)]">
              When registering an account, we store minimal credentials required to authenticate you and sync your ledgers:
              display name, username, email address, cryptographically salted password hash (bcrypt), and optional UPI ID
              (used solely for generating payment deep-links for group members).
            </p>
          </div>
          <div>
            <h3 className="font-bold text-sm mb-1">C. Group Ledger Data</h3>
            <p className="text-xs text-[var(--md-muted)]">
              Transaction title, currency, timestamp, amount, payer identifier, member split proportions, and optional
              settlement verification notes.
            </p>
          </div>
        </div>
      </section>

      {/* Section 4: Technical Security Safeguards */}
      <section className="space-y-3">
        <h2 className="text-xl md-display font-bold">4. Technical and Organizational Security Assurances</h2>
        <div className="md-card-raised p-5 space-y-3 text-sm leading-relaxed text-[var(--md-ink)]">
          <p>
            We implement comprehensive technical and organizational safeguards to ensure confidentiality, integrity, and
            availability:
          </p>
          <ul className="space-y-2 pl-2">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>Transport Layer Encryption:</strong> All client-server traffic is encrypted using modern TLS (HTTPS)
                protocols with strong cipher suites to prevent interception or tampering.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>Cryptographic Credential Hashing:</strong> Passwords are never stored in plain text; they are hashed
                using industry-standard bcrypt with unique cryptographic salts.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>Isolated Access Controls:</strong> Database queries enforce strict multi-tenant authorization barriers
                ensuring that non-members can never inspect or alter other groups&apos; ledgers.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>Self-Hosting Sovereignty:</strong> For organizations or individuals requiring total physical data
                containment, Fairshare provides full Docker-based self-hosting capabilities, enabling deployment within
                your own private infrastructure.
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Section 5: Data Sovereignty & Portability */}
      <section className="space-y-3">
        <h2 className="text-xl md-display font-bold">5. User Sovereignty, Portability &amp; Right to Erasure</h2>
        <div className="md-card-raised p-5 space-y-3 text-sm leading-relaxed text-[var(--md-ink)]">
          <p>
            You retain absolute sovereignty over your records at all times:
          </p>
          <ul className="space-y-2 pl-2">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>Full Data Export:</strong> You can download a complete, unencrypted JSON archive of all groups,
                expenses, and settlements at any time directly from the application interface.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-green)] shrink-0 mt-0.5" />
              <span>
                <strong>Immediate Right to Erasure:</strong> You may delete individual expenses, leave groups, or delete
                your entire account. Deletion immediately removes active data from operational databases.
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Section 6: Inquiries */}
      <section className="space-y-3">
        <h2 className="text-xl md-display font-bold">6. Governance and Inquiries</h2>
        <div className="md-card-raised p-5 space-y-2 text-sm leading-relaxed text-[var(--md-ink)]">
          <p>
            This privacy policy is governed by our open-source software principles and commitment to personal data privacy.
            For questions, audit inquiries, or data protection verifications, consult the public repository or deploy
            the self-hosted container instance for zero-dependency operation.
          </p>
        </div>
      </section>

      {/* FlightDeck-style Footer */}
      <footer className="relative z-10 max-w-4xl mx-auto mt-16 pt-8 pb-12 border-t border-[var(--md-border)] flex flex-col sm:flex-row items-center justify-between gap-6 flex-wrap">
        <Link href="/" className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
          <FairshareLogo
            size="sm"
            showWordmark={false}
            boxClassName="bg-[var(--md-green)] text-white shadow-sm"
          />
          <span className="text-[15px] font-bold text-[var(--md-ink)] tracking-tight">Fairshare</span>
        </Link>

        <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-7 text-sm font-medium">
          <Link href="/#how-it-works" className="text-[var(--md-muted)] hover:text-[var(--md-ink)] transition-colors">
            Features
          </Link>
          <Link href="/#get-started" className="text-[var(--md-muted)] hover:text-[var(--md-ink)] transition-colors">
            Get started
          </Link>
          <Link href="/#security-privacy" className="text-[var(--md-muted)] hover:text-[var(--md-ink)] transition-colors">
            Security
          </Link>
          <Link href="/privacy" className="text-[var(--md-green)] font-semibold">
            Privacy
          </Link>
        </div>

        <div className="font-mono text-[11.5px] text-[var(--md-muted)] tracking-wide">
          MIT · Web · iOS · Android
        </div>
      </footer>
    </div>
  );
}
