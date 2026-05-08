import { useEffect, useMemo, useState } from "react";
import { formatCurrency } from "../../utils/currency";

/**
 * POS Phase 1 (Step 4) — modifier selection modal for the dashboard POS.
 *
 * This modal only collects selections and emits them to the caller via
 * `onConfirm(selected_options)`. Required/min/max rules are validated
 * before confirm, and backend validates again as source of truth.
 */

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getGroupName(group) {
  return (
    group?.name ||
    group?.group_name ||
    group?.label ||
    group?.title ||
    "Options"
  );
}

function getOptionName(option) {
  return (
    option?.name ||
    option?.option_name ||
    option?.label ||
    option?.title ||
    "Option"
  );
}

function isSingleSelectGroup(group) {
  const maxSelect = Number(group?.max_select);
  return Number.isFinite(maxSelect) && maxSelect === 1;
}

function getSelectRules(group) {
  const required = Boolean(group?.is_required);
  const minRaw = Number(group?.min_select);
  const maxRaw = Number(group?.max_select);
  const min = Math.max(
    Number.isFinite(minRaw) ? Math.trunc(minRaw) : 0,
    required ? 1 : 0,
    0
  );
  const max =
    Number.isFinite(maxRaw) && Math.trunc(maxRaw) > 0
      ? Math.trunc(maxRaw)
      : null;

  return { required, min, max };
}

export default function PosModifierModal({
  open,
  item,
  groups,
  currency,
  loading,
  error,
  onClose,
  onConfirm,
}) {
  const [selectionByGroup, setSelectionByGroup] = useState({});
  const [selectionError, setSelectionError] = useState("");

  useEffect(() => {
    if (open) {
      setSelectionByGroup({});
      setSelectionError("");
    }
  }, [open, item?.id]);

  const safeGroups = useMemo(
    () => (Array.isArray(groups) ? groups : []),
    [groups]
  );

  const flattenedSelection = useMemo(() => {
    const result = [];

    safeGroups.forEach((group) => {
      const groupId = String(group?.id);
      const selectedIds = selectionByGroup[groupId];
      if (!selectedIds || selectedIds.length === 0) return;

      const options = Array.isArray(group?.options) ? group.options : [];
      selectedIds.forEach((optionId) => {
        const opt = options.find((o) => String(o?.id) === String(optionId));
        if (!opt) return;

        result.push({
          id: Number(opt.id),
          name: getOptionName(opt),
          price: toNumber(opt.price),
          group_name: getGroupName(group),
          group_id: Number(group.id),
        });
      });
    });

    return result;
  }, [safeGroups, selectionByGroup]);

  const extrasTotal = useMemo(
    () => flattenedSelection.reduce((sum, opt) => sum + toNumber(opt.price), 0),
    [flattenedSelection]
  );

  const basePrice = toNumber(item?.price);
  const previewUnitPrice = basePrice + extrasTotal;

  function handleToggleOption(group, option) {
    const groupId = String(group?.id);
    const optionId = Number(option?.id);

    if (!Number.isFinite(optionId)) return;

    setSelectionByGroup((prev) => {
      const current = Array.isArray(prev[groupId]) ? prev[groupId] : [];
      const rules = getSelectRules(group);

      if (isSingleSelectGroup(group)) {
        if (current.length === 1 && current[0] === optionId) {
          return { ...prev, [groupId]: [] };
        }
        return { ...prev, [groupId]: [optionId] };
      }

      if (current.includes(optionId)) {
        return {
          ...prev,
          [groupId]: current.filter((id) => id !== optionId),
        };
      }

      if (rules.max !== null && current.length >= rules.max) {
        return prev;
      }

      return { ...prev, [groupId]: [...current, optionId] };
    });
    if (selectionError) {
      setSelectionError("");
    }
  }

  function handleConfirm() {
    for (const group of safeGroups) {
      const groupId = String(group?.id);
      const selectedIds = Array.isArray(selectionByGroup[groupId])
        ? selectionByGroup[groupId]
        : [];
      const rules = getSelectRules(group);

      if (selectedIds.length < rules.min) {
        setSelectionError("Please select required options");
        return;
      }

      if (rules.max !== null && selectedIds.length > rules.max) {
        setSelectionError(`You can select up to ${rules.max} options`);
        return;
      }
    }

    if (typeof onConfirm === "function") {
      onConfirm(flattenedSelection);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 px-4 py-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Select modifiers"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.25)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[radial-gradient(circle_at_top_right,_rgba(239,68,68,0.2),_transparent_60%),linear-gradient(135deg,#0F172A,#111827)] px-5 py-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-red-200/90">
                Customize Item
              </p>
              <h2 className="mt-1 truncate text-xl font-black">
                {item?.name || "Item"}
              </h2>
              <p className="mt-1 text-xs font-semibold text-white/70">
                Base price {formatCurrency(basePrice, currency)}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path
                  d="M5 5l10 10M15 5L5 15"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {loading ? (
            <div className="flex h-40 items-center justify-center">
              <div className="flex items-center gap-3 text-sm font-semibold text-slate-500">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-red-600" />
                Loading modifiers...
              </div>
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
              {error}
            </div>
          ) : safeGroups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center">
              <p className="text-sm font-semibold text-slate-600">
                This item has no modifiers.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {safeGroups.map((group) => {
                const groupId = String(group?.id);
                const options = Array.isArray(group?.options)
                  ? group.options
                  : [];
                const selectedIds = selectionByGroup[groupId] || [];
                const single = isSingleSelectGroup(group);

                return (
                  <section key={groupId || getGroupName(group)}>
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {getGroupName(group)}
                      </h3>
                      <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400">
                        {(() => {
                          const rules = getSelectRules(group);
                          if (rules.max === 1) return "Pick one";
                          if (rules.min > 0) {
                            return rules.max !== null
                              ? `Pick ${rules.min}-${rules.max}`
                              : `Pick at least ${rules.min}`;
                          }
                          return rules.max !== null
                            ? `Pick up to ${rules.max}`
                            : "Pick any";
                        })()}
                      </span>
                    </div>

                    {options.length === 0 ? (
                      <p className="mt-2 text-xs font-medium text-slate-400">
                        No options available.
                      </p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {options.map((option) => {
                          const optionId = Number(option?.id);
                          const isSelected = selectedIds.includes(optionId);
                          const optionPrice = toNumber(option?.price);

                          return (
                            <li key={optionId || getOptionName(option)}>
                              <button
                                type="button"
                                onClick={() => handleToggleOption(group, option)}
                                aria-pressed={isSelected}
                                className={
                                  isSelected
                                    ? "flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-red-600 bg-red-50 px-4 py-3 text-left transition"
                                    : "flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-50"
                                }
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span
                                    aria-hidden="true"
                                    className={
                                      single
                                        ? isSelected
                                          ? "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-[5px] border-[var(--color-primary)] bg-white"
                                          : "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white"
                                        : isSelected
                                          ? "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-md border-2 border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                                          : "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white"
                                    }
                                  >
                                    {!single && isSelected ? (
                                      <svg
                                        viewBox="0 0 12 12"
                                        fill="none"
                                        className="h-3 w-3"
                                      >
                                        <path
                                          d="M2.5 6.5l2.2 2.2L9.5 3.5"
                                          stroke="currentColor"
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                    ) : null}
                                  </span>

                                  <span className="truncate text-sm font-bold text-slate-900">
                                    {getOptionName(option)}
                                  </span>
                                </div>

                                <span
                                  className={
                                    optionPrice > 0
                                      ? "shrink-0 text-xs font-extrabold tabular-nums text-red-700"
                                      : "shrink-0 text-xs font-semibold text-slate-400"
                                  }
                                >
                                  {optionPrice > 0
                                    ? `+ ${formatCurrency(optionPrice, currency)}`
                                    : "Free"}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 bg-slate-50/60 px-5 py-4">
          {selectionError ? (
            <div
              role="alert"
              className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
            >
              {selectionError}
            </div>
          ) : null}

          <div className="flex items-center justify-between text-sm">
            <span className="font-bold text-slate-600">Unit price</span>
            <span className="text-base font-black tabular-nums text-slate-900">
              {formatCurrency(previewUnitPrice, currency)}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[auto_1fr]">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleConfirm}
              disabled={loading || Boolean(error)}
              className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-4 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(14,165,233,0.25)] transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Add to Ticket
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
