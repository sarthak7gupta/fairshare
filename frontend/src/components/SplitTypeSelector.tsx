"use client";

import React from "react";

export type SplitType = "EQUAL" | "EXACT" | "SHARES" | "PERCENTAGE" | "ADJUSTMENT";

interface Props {
  selected: SplitType;
  onChange: (type: SplitType) => void;
  /** When set, only these modes are shown (e.g. multi-payer without +/-). */
  allowed?: SplitType[];
}

const MODES: { id: SplitType; label: string; desc: string }[] = [
  { id: "EQUAL", label: "Equal", desc: "Fair rotation" },
  { id: "EXACT", label: "Exact", desc: "Fixed $" },
  { id: "SHARES", label: "Shares", desc: "Ratios (1x, 2x)" },
  { id: "PERCENTAGE", label: "%", desc: "Must sum 100%" },
  { id: "ADJUSTMENT", label: "+/-", desc: "Base +/- delta" },
];

export const SplitTypeSelector: React.FC<Props> = ({ selected, onChange, allowed }) => {
  const modes = allowed ? MODES.filter((m) => allowed.includes(m.id)) : MODES;
  return (
    <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
      {modes.map((mode) => {
        const isSelected = selected === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            onClick={() => onChange(mode.id)}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
              isSelected
                ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
            title={mode.desc}
          >
            {mode.label}
          </button>
        );
      })}
    </div>
  );
};
