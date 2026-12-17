"use client";

import React from "react";
import { SplitType, SplitTypeSelector } from "./SplitTypeSelector";

type Member = { id: string; name: string };

const PAYER_SPLIT_MODES: SplitType[] = ["EQUAL", "EXACT", "SHARES", "PERCENTAGE"];

type Props = {
  members: Member[];
  currentUserId: string;
  multiPayer: boolean;
  onMultiPayerChange: (v: boolean) => void;
  payerId: string;
  onPayerIdChange: (id: string) => void;
  selectedPayers: string[];
  onTogglePayer: (id: string) => void;
  payerType: SplitType;
  onPayerTypeChange: (t: SplitType) => void;
  payerExact: Record<string, number>;
  onPayerExactChange: (map: Record<string, number>) => void;
  payerShares: Record<string, number>;
  onPayerSharesChange: (map: Record<string, number>) => void;
  payerPercentages: Record<string, number>;
  onPayerPercentagesChange: (map: Record<string, number>) => void;
  currencySymbol: string;
  amount: number;
};

export function MultiPayerSection({
  members,
  currentUserId,
  multiPayer,
  onMultiPayerChange,
  payerId,
  onPayerIdChange,
  selectedPayers,
  onTogglePayer,
  payerType,
  onPayerTypeChange,
  payerExact,
  onPayerExactChange,
  payerShares,
  onPayerSharesChange,
  payerPercentages,
  onPayerPercentagesChange,
  currencySymbol,
  amount,
}: Props) {
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
        <input
          type="checkbox"
          checked={multiPayer}
          onChange={(e) => onMultiPayerChange(e.target.checked)}
          className="rounded text-emerald-600"
        />
        Multiple people paid (Splitwise-style)
      </label>

      {!multiPayer ? (
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
            Paid by
          </label>
          <select
            value={payerId}
            onChange={(e) => onPayerIdChange(e.target.value)}
            className="w-full px-3.5 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-sm"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === currentUserId ? `You (${m.name})` : m.name}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Who paid?
            </label>
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {members.map((m) => (
                <label key={m.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedPayers.includes(m.id)}
                    onChange={() => onTogglePayer(m.id)}
                    className="rounded text-emerald-600"
                  />
                  {m.id === currentUserId ? "You" : m.name}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Payment split
            </label>
            <SplitTypeSelector
              selected={payerType}
              onChange={onPayerTypeChange}
              allowed={PAYER_SPLIT_MODES}
            />
          </div>
          {payerType === "EXACT" && selectedPayers.length > 0 ? (
            <div className="space-y-2">
              {selectedPayers.map((id) => {
                const m = members.find((x) => x.id === id);
                return (
                  <div key={id} className="flex items-center justify-between gap-2 text-sm">
                    <span>{id === currentUserId ? "You" : m?.name}</span>
                    <input
                      type="number"
                      step="0.01"
                      value={payerExact[id] ?? ""}
                      onChange={(e) =>
                        onPayerExactChange({
                          ...payerExact,
                          [id]: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-24 px-2 py-1 text-right font-mono text-xs border rounded"
                      placeholder={currencySymbol}
                    />
                  </div>
                );
              })}
              {amount > 0 ? (
                <p className="text-[10px] text-slate-500">
                  Must sum to {currencySymbol}
                  {amount.toFixed(2)}
                </p>
              ) : null}
            </div>
          ) : null}
          {payerType === "SHARES" && selectedPayers.length > 0 ? (
            <div className="space-y-2">
              {selectedPayers.map((id) => {
                const m = members.find((x) => x.id === id);
                return (
                  <div key={id} className="flex items-center justify-between gap-2 text-sm">
                    <span>{id === currentUserId ? "You" : m?.name}</span>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={payerShares[id] ?? 1}
                      onChange={(e) =>
                        onPayerSharesChange({
                          ...payerShares,
                          [id]: parseInt(e.target.value, 10) || 1,
                        })
                      }
                      className="w-20 px-2 py-1 text-right font-mono text-xs border rounded"
                    />
                  </div>
                );
              })}
              <p className="text-[10px] text-slate-500">Share ratios (e.g. 2 paid twice what 1 paid)</p>
            </div>
          ) : null}
          {payerType === "PERCENTAGE" && selectedPayers.length > 0 ? (
            <div className="space-y-2">
              {selectedPayers.map((id) => {
                const m = members.find((x) => x.id === id);
                return (
                  <div key={id} className="flex items-center justify-between gap-2 text-sm">
                    <span>{id === currentUserId ? "You" : m?.name}</span>
                    <input
                      type="number"
                      step="0.01"
                      value={payerPercentages[id] ?? ""}
                      onChange={(e) =>
                        onPayerPercentagesChange({
                          ...payerPercentages,
                          [id]: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-20 px-2 py-1 text-right font-mono text-xs border rounded"
                      placeholder="%"
                    />
                  </div>
                );
              })}
              <p className="text-[10px] text-slate-500">Percents must sum to 100%</p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
