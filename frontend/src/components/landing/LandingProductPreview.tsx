"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, History, PlusCircle, QrCode, Search, Users } from "lucide-react";

type Slide = {
  id: string;
  label: string;
  content: ReactNode;
};

function MockChrome({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--md-border)]">
        <span className="text-[10px] font-black uppercase tracking-wider text-[var(--md-muted)]">
          {label}
        </span>
        <span className="text-[10px] font-mono text-[var(--md-green)]">Preview</span>
      </div>
      {children}
    </>
  );
}

function DashboardSlide() {
  return (
    <MockChrome label="Dashboard">
      <div className="md-card p-3 mb-3 flex justify-between items-start gap-2">
        <div>
          <p className="text-[9px] font-black uppercase tracking-wider text-[var(--md-muted)]">
            Overall net balance
          </p>
          <p className="text-[9px] text-[var(--md-muted)] mt-0.5">Groups & friends · by currency</p>
        </div>
        <p className="text-[11px] font-bold font-mono text-[var(--md-green)] text-right leading-snug">
          you are owed ₹1,240
        </p>
      </div>
      <p className="text-[9px] font-black uppercase tracking-wider text-[var(--md-muted)] flex items-center gap-1 mb-2">
        <Users className="h-3 w-3 text-[var(--md-green)]" />
        Groups (3)
      </p>
      <div className="space-y-2">
        {[
          { name: "Flatmates · INR", net: "+₹620", pos: true },
          { name: "Goa trip · INR", net: "+₹420", pos: true },
          { name: "Office lunch club", net: "−₹200", pos: false },
        ].map((g) => (
          <div
            key={g.name}
            className="md-card p-2.5 flex justify-between items-center text-[11px] font-bold"
          >
            <span>{g.name}</span>
            <span
              className={`font-mono text-[10px] ${g.pos ? "text-[var(--md-green)]" : "text-rose-600 dark:text-rose-400"}`}
            >
              {g.net}
            </span>
          </div>
        ))}
      </div>
    </MockChrome>
  );
}

function GroupSlide() {
  return (
    <MockChrome label="Group · Flatmates">
      <div className="flex gap-2 mb-3">
        <span className="md-btn-green text-[9px] py-1 px-2 pointer-events-none">
          <PlusCircle className="h-3 w-3 inline mr-0.5" />
          Expense
        </span>
        <span className="text-[9px] px-2 py-1 rounded-lg border-2 border-[var(--md-border)] text-[var(--md-muted)] font-bold">
          4 members
        </span>
      </div>
      <label className="relative flex items-center mb-2 pointer-events-none">
        <Search className="h-3 w-3 absolute left-2 text-[var(--md-muted)]" />
        <span className="block w-full pl-7 pr-2 py-1 text-[9px] rounded-lg border border-[var(--md-border)] bg-[var(--md-surface-raised)] text-[var(--md-muted)]">
          rapido
        </span>
      </label>
      <div className="md-card rounded-lg divide-y divide-[var(--md-border)] overflow-hidden mb-3">
        {[
          { desc: "Rapido office", meta: "Equal · You paid", amt: "₹186" },
        ].map((e) => (
          <div key={e.desc} className="p-2.5 flex justify-between gap-2 text-[10px]">
            <div>
              <p className="font-bold">{e.desc}</p>
              <p className="text-[var(--md-muted)] text-[9px] mt-0.5">{e.meta}</p>
            </div>
            <span className="font-mono font-bold shrink-0">{e.amt}</span>
          </div>
        ))}
      </div>
      <p className="text-[9px] font-black uppercase text-[var(--md-muted)] mb-1.5">Simplified debts</p>
      <div className="md-card-raised p-2.5 text-[10px] font-semibold flex items-center gap-1 flex-wrap">
        <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
          You
        </span>
        <span className="text-[var(--md-muted)]">→</span>
        <span className="px-1.5 py-0.5 rounded bg-[var(--md-green-soft)] text-[var(--md-green)]">
          Priya ₹440
        </span>
      </div>
    </MockChrome>
  );
}

function SettleSlide() {
  return (
    <MockChrome label="Settle up · UPI">
      <div className="md-card p-3 mb-3">
        <p className="text-[10px] font-bold">You → Priya</p>
        <p className="text-lg font-black font-mono text-[var(--md-green)] mt-1">₹440.00</p>
        <p className="text-[9px] text-[var(--md-muted)] mt-1">After simplification · INR</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="md-card p-2 flex flex-col items-center justify-center gap-1 min-h-[88px]">
          <div className="w-14 h-14 rounded-lg border-2 border-dashed border-[var(--md-border)] flex items-center justify-center bg-[var(--md-surface-raised)]">
            <QrCode className="h-8 w-8 text-[var(--md-green)]" strokeWidth={1.5} />
          </div>
          <span className="text-[9px] font-bold text-[var(--md-muted)]">Scan QR</span>
        </div>
        <div className="space-y-2 text-[10px]">
          <div className="md-btn-green w-full text-center py-2 pointer-events-none text-[9px]">
            Pay with UPI
          </div>
          <div className="md-card p-2 text-[9px] text-[var(--md-muted)] leading-relaxed">
            Deep link to GPay / PhonePe with amount & note prefilled from profile UPI ID.
          </div>
        </div>
      </div>
    </MockChrome>
  );
}

function ActivitySlide() {
  return (
    <MockChrome label="Activity">
      <p className="text-[9px] font-black uppercase tracking-wider text-[var(--md-muted)] flex items-center gap-1 mb-2">
        <History className="h-3 w-3 text-[var(--md-green)]" />
        Recent
      </p>
      <div className="space-y-2">
        {[
          {
            icon: <PlusCircle className="h-3.5 w-3.5 text-emerald-500" />,
            line: "You added 'Groceries' (INR 1,200.00)",
            when: "Today, 7:42 pm",
          },
          {
            icon: <span className="text-blue-500 text-xs">⇄</span>,
            line: "You paid Priya INR 200.00",
            when: "Yesterday",
          },
          {
            icon: <Users className="h-3.5 w-3.5 text-indigo-500" />,
            line: "You added Rahul to Flatmates",
            when: "Mon",
          },
        ].map((a) => (
          <div key={a.line} className="md-card p-2.5 flex gap-2 items-start">
            <span className="mt-0.5 shrink-0">{a.icon}</span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold leading-snug">{a.line}</p>
              <p className="text-[9px] text-[var(--md-muted)] mt-0.5">{a.when}</p>
            </div>
          </div>
        ))}
      </div>
    </MockChrome>
  );
}

const SLIDES: Slide[] = [
  { id: "dashboard", label: "Dashboard", content: <DashboardSlide /> },
  { id: "group", label: "Group", content: <GroupSlide /> },
  { id: "settle", label: "UPI settle", content: <SettleSlide /> },
  { id: "activity", label: "Activity", content: <ActivitySlide /> },
];

const AUTO_MS = 6000;

/** Carousel of in-app UI mockups for the marketing hero. */
export function LandingProductPreview() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const go = useCallback((next: number) => {
    setIndex((next + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    if (paused) return;
    const t = window.setInterval(() => {
      setIndex((i) => (i + 1) % SLIDES.length);
    }, AUTO_MS);
    return () => window.clearInterval(t);
  }, [paused]);

  return (
    <div
      className="relative w-full max-w-md mx-auto lg:mx-0 lg:ml-auto"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="md-card-raised p-4 rotate-[-0.5deg] min-h-[320px] flex flex-col">
        <div className="flex-1 relative">
          {SLIDES.map((slide, i) => (
            <div
              key={slide.id}
              className={`transition-opacity duration-500 ${i === index ? "opacity-100 relative" : "opacity-0 absolute inset-0 pointer-events-none"}`}
              aria-hidden={i !== index}
            >
              {slide.content}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-[var(--md-border)]">
          <button
            type="button"
            className="md-nav-icon-btn !text-[var(--md-ink)] p-1.5 rounded-lg border border-[var(--md-border)]"
            aria-label="Previous preview"
            onClick={() => go(index - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex flex-wrap justify-center gap-1.5">
            {SLIDES.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Show ${slide.label} preview`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => setIndex(i)}
                className={`text-[9px] font-bold px-2 py-1 rounded-full transition-colors ${
                  i === index
                    ? "bg-[var(--md-green-fill)] text-[var(--md-green-fg)]"
                    : "bg-[var(--md-green-soft)] text-[var(--md-green)]"
                }`}
              >
                {slide.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="md-nav-icon-btn !text-[var(--md-ink)] p-1.5 rounded-lg border border-[var(--md-border)]"
            aria-label="Next preview"
            onClick={() => go(index + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
