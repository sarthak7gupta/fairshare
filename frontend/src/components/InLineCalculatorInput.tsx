"use client";

import React, { useState, useEffect } from "react";
import { Calculator } from "lucide-react";

interface Props {
  value: number;
  onChange: (val: number) => void;
  currency?: string;
  placeholder?: string;
}

export const InLineCalculatorInput: React.FC<Props> = ({
  value,
  onChange,
  currency = "$",
  placeholder = "0.00",
}) => {
  const [expr, setExpr] = useState<string>(value > 0 ? value.toString() : "");
  const [evaluated, setEvaluated] = useState<number | null>(value > 0 ? value : null);

  useEffect(() => {
    if (value !== evaluated) {
      setExpr(value > 0 ? value.toString() : "");
      setEvaluated(value > 0 ? value : null);
    }
  }, [value]);

  const evaluateExpression = (input: string): number | null => {
    if (!input.trim()) return null;
    // Allow only numbers and arithmetic operators
    const sanitized = input.replace(/[^0-9+\-*/.() ]/g, "");
    if (!sanitized) return null;
    try {
      // Safe arithmetic evaluator
      const fn = new Function(`"use strict"; return (${sanitized})`);
      const res = fn();
      if (typeof res === "number" && !isNaN(res) && isFinite(res) && res >= 0) {
        return Math.round(res * 100) / 100;
      }
    } catch {
      // Ignore evaluation error while typing
    }
    return null;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setExpr(val);
    const parsed = evaluateExpression(val);
    setEvaluated(parsed);
    if (parsed !== null) {
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    if (evaluated !== null) {
      setExpr(evaluated.toFixed(2));
      onChange(evaluated);
    }
  };

  return (
    <div className="relative flex flex-col">
      <div className="relative flex items-center">
        <span className="absolute left-3 text-slate-400 font-medium select-none">
          {currency}
        </span>
        <input
          type="text"
          value={expr}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          className="w-full pl-8 pr-10 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono tabular-nums text-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <Calculator className="absolute right-3 w-5 h-5 text-slate-400 pointer-events-none" />
      </div>
      {expr && evaluated !== null && expr !== evaluated.toString() && (
        <span className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 pl-1 font-mono">
          = {currency} {evaluated.toFixed(2)}
        </span>
      )}
    </div>
  );
};
