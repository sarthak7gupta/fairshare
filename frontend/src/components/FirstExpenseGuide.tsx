"use client";

import React from "react";
import { Check, Circle, Lightbulb, Sparkles } from "lucide-react";
import { currencySymbol } from "@/lib/currency";

type GuideMode = "empty-state" | "modal";

interface ChecklistInput {
  hasDescription: boolean;
  hasAmount: boolean;
  hasPayer: boolean;
  participantCount: number;
}

interface Props {
  mode: GuideMode;
  currency?: string;
  checklist?: ChecklistInput;
  onStart?: () => void;
}

const STEPS = [
  {
    title: "Name the expense",
    detail: "Dinner, groceries, rent — something everyone will recognize later.",
  },
  {
    title: "Enter the total & who paid",
    detail: "The full bill amount and the person who actually swiped their card or UPI.",
  },
  {
    title: "Pick who splits it",
    detail: "Equal split works for most shared meals. Uncheck anyone who didn’t participate.",
  },
  {
    title: "Create expense",
    detail: "Balances and simplified debts update instantly — no waiting.",
  },
];

function ChecklistRow({
  done,
  label,
  hint,
}: {
  done: boolean;
  label: string;
  hint?: string;
}) {
  return (
    <li className="flex gap-2.5 text-left">
      <span
        className={`mt-0.5 shrink-0 ${
          done ? "text-emerald-600 dark:text-emerald-400" : "text-slate-300 dark:text-slate-600"
        }`}
      >
        {done ? <Check className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
      </span>
      <span>
        <span
          className={`text-sm font-medium ${
            done
              ? "text-slate-500 dark:text-slate-400 line-through"
              : "text-slate-800 dark:text-slate-200"
          }`}
        >
          {label}
        </span>
        {hint && !done && (
          <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">{hint}</span>
        )}
      </span>
    </li>
  );
}

export function FirstExpenseGuide({ mode, currency = "INR", checklist, onStart }: Props) {
  const sym = currencySymbol(currency);

  if (mode === "empty-state") {
    return (
      <div className="text-left max-w-md mx-auto space-y-4">
        <div className="flex items-start gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/50 p-3">
          <Lightbulb className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-xs text-emerald-900 dark:text-emerald-100 leading-relaxed">
            <span className="font-semibold">First expense?</span> Fairshare splits the bill and
            tracks who owes whom. Most people finish in under a minute.
          </p>
        </div>

        <ol className="space-y-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">
                {i + 1}
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {step.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="text-[11px] text-slate-400 font-mono">
          Example: &quot;Team lunch&quot; • {sym}1,200 • paid by you • split equally with 3 people
        </p>

        {onStart && (
          <button
            type="button"
            onClick={onStart}
            className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors"
          >
            Add First Expense
          </button>
        )}
      </div>
    );
  }

  if (!checklist) return null;

  const splitReady = checklist.participantCount > 0;

  return (
    <div className="mb-4 rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/80 dark:bg-emerald-950/25 p-3.5 space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Quick guide — your first expense
        </p>
      </div>
      <ul className="space-y-2.5">
        <ChecklistRow
          done={checklist.hasDescription}
          label="Add a short description"
          hint="e.g. Groceries, Uber to airport"
        />
        <ChecklistRow
          done={checklist.hasAmount}
          label={`Enter total amount (${sym})`}
          hint="Use the calculator for quick math"
        />
        <ChecklistRow
          done={checklist.hasPayer}
          label="Confirm who paid"
          hint="Everyone else will owe their share to this person"
        />
        <ChecklistRow
          done={splitReady}
          label="Choose participants"
          hint="Equal split is selected — uncheck anyone not involved"
        />
      </ul>
    </div>
  );
}

export function FieldHint({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">{children}</p>
  );
}
