"use client";

import React, { useState, useEffect } from "react";
import { X, Calendar, FileText, Check, AlertCircle } from "lucide-react";
import { InLineCalculatorInput } from "./InLineCalculatorInput";
import { SplitTypeSelector, SplitType } from "./SplitTypeSelector";
import { MultiPayerSection } from "./MultiPayerSection";
import { DEFAULT_CURRENCY, CURRENCY_OPTIONS, currencySymbol, roundMoney } from "@/lib/currency";
import { normalizeExpenseDescription } from "@/lib/normalizeText";
import { suggestCategory, categoryLabel, CATEGORY_OPTIONS } from "@/lib/categorizer";
import { api, isGuestMode } from "@/lib/api";
import { showToast } from "@/lib/toast";
import { FirstExpenseGuide, FieldHint } from "./FirstExpenseGuide";

export function ExpenseValidationBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="w-full sm:w-auto sm:max-w-sm p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex items-center gap-2 text-rose-600 dark:text-rose-400 text-xs font-medium">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

interface Member {
  id: string;
  name: string;
}

const QUICK_DESCRIPTION_TAGS = [
  "Rent",
  "Auto / Rapido",
  "Toll",
  "Chai",
  "Office lunch",
  "Trip day",
  "Wedding",
  "Tip + service",
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
  members: Member[];
  currentUserId: string;
  defaultCurrency?: string;
  initialData?: any;
  /** Show onboarding hints when the group has no expenses yet */
  isFirstExpense?: boolean;
  /** Surface validation errors outside the modal (e.g. above page “Add expense”) */
  onValidationError?: (message: string | null) => void;
}

export const ExpenseModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSubmit,
  members,
  currentUserId,
  defaultCurrency = DEFAULT_CURRENCY,
  initialData,
  isFirstExpense = false,
  onValidationError,
}) => {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState<number>(0);
  const [currency, setCurrency] = useState(defaultCurrency);
  const [payerId, setPayerId] = useState(currentUserId);
  const [multiPayer, setMultiPayer] = useState(false);
  const [selectedPayers, setSelectedPayers] = useState<string[]>([]);
  const [payerType, setPayerType] = useState<SplitType>("EQUAL");
  const [payerExact, setPayerExact] = useState<Record<string, number>>({});
  const [payerShares, setPayerShares] = useState<Record<string, number>>({});
  const [payerPercentages, setPayerPercentages] = useState<Record<string, number>>({});
  const [splitType, setSplitType] = useState<SplitType>("EQUAL");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [exactAmounts, setExactAmounts] = useState<Record<string, number>>({});
  const [shares, setShares] = useState<Record<string, number>>({});
  const [percentages, setPercentages] = useState<Record<string, number>>({});
  const [adjustments, setAdjustments] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [category, setCategory] = useState("other");
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [conversionInfo, setConversionInfo] = useState<{ converted: number; rate: number } | null>(null);

  useEffect(() => {
    if (currency === defaultCurrency || amount <= 0) {
      setConversionInfo(null);
      return;
    }
    let active = true;
    api.convertCurrency({ amount, from_currency: currency, to_currency: defaultCurrency })
      .then((res) => {
        if (active) setConversionInfo({ converted: res.converted_amount, rate: res.rate });
      })
      .catch(() => {
        if (active) setConversionInfo(null);
      });
    return () => {
      active = false;
    };
  }, [amount, currency, defaultCurrency]);

  useEffect(() => {
    if (initialData) {
      setDescription(normalizeExpenseDescription(initialData.description));
      setAmount(initialData.amount || 0);
      setCurrency(initialData.currency || defaultCurrency);
      setPayerId(initialData.payer_id || currentUserId);
      if (initialData.payers?.length > 1) {
        setMultiPayer(true);
        setSelectedPayers(initialData.payers.map((p: { user_id: string }) => p.user_id));
        setPayerType((initialData.payer_type as SplitType) || "EQUAL");
        const pd = initialData.payer_data as Record<string, Record<string, number>> | null | undefined;
        setPayerExact(pd?.exact ?? {});
        setPayerShares(pd?.shares ?? {});
        setPayerPercentages(pd?.percentages ?? {});
      } else {
        setMultiPayer(false);
        setSelectedPayers([initialData.payer_id || currentUserId]);
        setPayerType("EQUAL");
      }
      setSplitType(initialData.split_type || "EQUAL");
      setNotes(initialData.notes || "");
      setCategory(initialData.category || "other");
      setCategoryTouched(Boolean(initialData.category));
      if (initialData.splits) {
        setSelectedMembers(initialData.splits.map((s: any) => s.user_id));
      }
    } else {
      setDescription("");
      setAmount(0);
      setCurrency(defaultCurrency);
      setPayerId(currentUserId);
      setMultiPayer(false);
      setSelectedPayers(members.map((m) => m.id));
      setPayerType("EQUAL");
      setPayerExact({});
      setPayerShares({});
      setPayerPercentages({});
      setSplitType("EQUAL");
      setSelectedMembers(members.map((m) => m.id));
      setNotes("");
      setCategory("other");
      setCategoryTouched(false);
    }
  }, [initialData, isOpen, members, currentUserId, defaultCurrency]);

  useEffect(() => {
    if (!isOpen) {
      setValidationMessage(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isGuestMode() || categoryTouched || !description.trim()) return;
    setCategory(suggestCategory(description, notes));
  }, [description, notes, categoryTouched]);

  if (!isOpen) return null;

  const togglePayer = (id: string) => {
    if (selectedPayers.includes(id)) {
      if (selectedPayers.length > 1) {
        setSelectedPayers(selectedPayers.filter((m) => m !== id));
      }
    } else {
      setSelectedPayers([...selectedPayers, id]);
    }
  };

  const toggleMember = (id: string) => {
    if (selectedMembers.includes(id)) {
      if (selectedMembers.length > 1) {
        setSelectedMembers(selectedMembers.filter((m) => m !== id));
      }
    } else {
      setSelectedMembers([...selectedMembers, id]);
    }
  };

  const showHints = isFirstExpense && !initialData;
  const guest = isGuestMode();

  const reportError = (msg: string) => {
    setValidationMessage(msg);
    showToast(msg);
    onValidationError?.(msg);
  };

  const clearError = () => {
    setValidationMessage(null);
    onValidationError?.(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    const sym = currencySymbol(currency);
    const cleanDescription = normalizeExpenseDescription(description);
    if (!cleanDescription) {
      reportError("Please enter a description");
      return;
    }
    if (amount <= 0) {
      reportError("Please enter a valid amount greater than 0");
      return;
    }
    if (selectedMembers.length === 0) {
      reportError("Select at least one participant");
      return;
    }
    if (multiPayer) {
      if (selectedPayers.length === 0) {
        reportError("Select at least one payer");
        return;
      }
      if (payerType === "EXACT") {
        const sum = selectedPayers.reduce((acc, uid) => acc + roundMoney(payerExact[uid] || 0), 0);
        const total = roundMoney(amount);
        if (Math.abs(sum - total) > 0.01) {
          reportError(`Payer amounts must equal total (${sym}${total.toFixed(2)})`);
          return;
        }
      } else if (payerType === "PERCENTAGE") {
        const sum = selectedPayers.reduce((acc, uid) => acc + (payerPercentages[uid] || 0), 0);
        if (Math.abs(sum - 100) > 0.01) {
          reportError(`Payer percentages must sum to 100% (currently ${sum.toFixed(1)}%)`);
          return;
        }
      } else if (payerType === "SHARES") {
        for (const uid of selectedPayers) {
          const s = payerShares[uid] ?? 1;
          if (!Number.isFinite(s) || s <= 0) {
            reportError("Each payer needs a positive share count");
            return;
          }
        }
      }
    }

    const splitData: Record<string, any> = {};
    if (splitType === "EXACT") {
      const roundedExact: Record<string, number> = {};
      for (const uid of selectedMembers) {
        roundedExact[uid] = roundMoney(exactAmounts[uid] || 0);
      }
      splitData.exact = roundedExact;
      const sum = selectedMembers.reduce((acc, uid) => acc + (roundedExact[uid] || 0), 0);
      const total = roundMoney(amount);
      if (Math.abs(sum - total) > 0.01) {
        reportError(
          `Exact amounts sum (${sym}${sum.toFixed(2)}) must equal total (${sym}${total.toFixed(2)})`,
        );
        return;
      }
    } else if (splitType === "SHARES") {
      splitData.shares = shares;
    } else if (splitType === "PERCENTAGE") {
      splitData.percentages = percentages;
      const sum = selectedMembers.reduce((acc, uid) => acc + (percentages[uid] || 0), 0);
      if (Math.abs(sum - 100) > 0.01) {
        reportError(`Percentages sum (${sum}%) must equal 100%`);
        return;
      }
    } else if (splitType === "ADJUSTMENT") {
      splitData.adjustments = adjustments;
    }

    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        description: cleanDescription,
        amount: roundMoney(amount),
        currency,
        split_type: splitType,
        participant_ids: selectedMembers,
        split_data: splitData,
        notes,
        category,
      };
      if (multiPayer) {
        payload.payer_ids = selectedPayers;
        payload.payer_type = payerType;
        payload.payer_id = selectedPayers[0];
        if (payerType === "EXACT") {
          payload.payer_data = { exact: payerExact };
        } else if (payerType === "SHARES") {
          payload.payer_data = { shares: payerShares };
        } else if (payerType === "PERCENTAGE") {
          payload.payer_data = { percentages: payerPercentages };
        }
      } else {
        payload.payer_id = payerId;
      }
      await onSubmit(payload);
      clearError();
      onClose();
    } catch (err: any) {
      reportError(err.message || "Failed to save expense");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="md-card-raised p-6 max-w-lg w-full relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">
          {initialData ? "Edit Expense" : "Add an Expense"}
        </h3>

        {showHints && (
          <FirstExpenseGuide
            mode="modal"
            currency={currency}
            checklist={{
              hasDescription: description.trim().length > 0,
              hasAmount: amount > 0,
              hasPayer: Boolean(payerId),
              participantCount: selectedMembers.length,
            }}
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Description
            </label>
            <input
              type="text"
              value={description ?? ""}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Grocery run, Dinner at Luigi's"
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
              autoFocus={showHints}
            />
            {showHints && !description.trim() && (
              <FieldHint>What was this purchase? Keep it short — you can add details in Notes.</FieldHint>
            )}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {QUICK_DESCRIPTION_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="text-[10px] px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300"
                  onClick={() => setDescription(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                Amount (with calculator)
              </label>
              <InLineCalculatorInput
                value={amount}
                onChange={setAmount}
                currency={currencySymbol(currency)}
              />
              {showHints && amount <= 0 && (
                <FieldHint>Total bill before splitting — not your share alone.</FieldHint>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-3 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol}) — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {conversionInfo && (
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-mono text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
              <span>
                ≈ {defaultCurrency} {conversionInfo.converted.toFixed(2)}
              </span>
              <span className="text-[11px] text-[var(--md-muted)] font-sans">
                Rate: 1 {currency} = {conversionInfo.rate} {defaultCurrency}
              </span>
            </div>
          )}

          {!guest && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => {
                setCategoryTouched(true);
                setCategory(e.target.value);
              }}
              className="w-full px-3.5 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm"
            >
              {CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            {!categoryTouched && description.trim() && (
              <p className="text-[10px] text-[var(--md-muted)] mt-1">
                Auto: {categoryLabel(category)} from description
              </p>
            )}
          </div>
          )}

          <MultiPayerSection
            members={members}
            currentUserId={currentUserId}
            multiPayer={multiPayer}
            onMultiPayerChange={(v) => {
              setMultiPayer(v);
              if (v && selectedPayers.length === 0) {
                setSelectedPayers([payerId]);
              }
            }}
            payerId={payerId}
            onPayerIdChange={setPayerId}
            selectedPayers={selectedPayers}
            onTogglePayer={togglePayer}
            payerType={payerType}
            onPayerTypeChange={setPayerType}
            payerExact={payerExact}
            onPayerExactChange={setPayerExact}
            payerShares={payerShares}
            onPayerSharesChange={setPayerShares}
            payerPercentages={payerPercentages}
            onPayerPercentagesChange={setPayerPercentages}
            currencySymbol={currencySymbol(currency)}
            amount={amount}
          />
          {showHints && !multiPayer && (
            <FieldHint>
              Who fronted the money? Others&apos; shares count as owed to them until someone settles up.
            </FieldHint>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                Split Mode
              </label>
            </div>
            <SplitTypeSelector selected={splitType} onChange={setSplitType} />
            {showHints && splitType === "EQUAL" && (
              <FieldHint>
                Equal divides the total evenly. Switch to Exact, %, or Shares if someone ate less or paid a
                different share.
              </FieldHint>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
              Participants ({selectedMembers.length})
            </label>
            <div className="space-y-2 max-h-48 overflow-y-auto p-1">
              {members.map((m) => {
                const isSelected = selectedMembers.includes(m.id);

                return (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between p-2.5 rounded-lg border text-sm transition-colors ${
                      isSelected
                        ? "bg-slate-50 dark:bg-slate-800/60 border-slate-300 dark:border-slate-700"
                        : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 opacity-60"
                    }`}
                  >
                    <label className="flex items-center gap-2 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleMember(m.id)}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {m.id === currentUserId ? "You" : m.name}
                      </span>
                    </label>

                    {isSelected && splitType === "EXACT" && (
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Amount"
                        value={exactAmounts[m.id] || ""}
                        onChange={(e) =>
                          setExactAmounts({ ...exactAmounts, [m.id]: parseFloat(e.target.value) || 0 })
                        }
                        className="w-24 px-2 py-1 text-right font-mono text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded"
                      />
                    )}

                    {isSelected && splitType === "SHARES" && (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="1"
                          min="1"
                          placeholder="1"
                          value={shares[m.id] || 1}
                          onChange={(e) =>
                            setShares({ ...shares, [m.id]: parseInt(e.target.value) || 1 })
                          }
                          className="w-14 px-2 py-1 text-center font-mono text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded"
                        />
                        <span className="text-xs text-slate-400">shares</span>
                      </div>
                    )}

                    {isSelected && splitType === "PERCENTAGE" && (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="0.1"
                          placeholder="%"
                          value={percentages[m.id] || ""}
                          onChange={(e) =>
                            setPercentages({
                              ...percentages,
                              [m.id]: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-16 px-2 py-1 text-right font-mono text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded"
                        />
                        <span className="text-xs text-slate-400">%</span>
                      </div>
                    )}

                    {isSelected && splitType === "ADJUSTMENT" && (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="+/- 0.00"
                          value={adjustments[m.id] || ""}
                          onChange={(e) =>
                            setAdjustments({
                              ...adjustments,
                              [m.id]: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-20 px-2 py-1 text-right font-mono text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Receipt saved, tip included"
              className="w-full px-3.5 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <ExpenseValidationBanner message={validationMessage} />

          <div className="flex gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {loading ? "Saving..." : initialData ? "Save Changes" : "Create Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
