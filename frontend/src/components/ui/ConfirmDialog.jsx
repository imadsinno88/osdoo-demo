import { useEffect, useMemo, useState } from "react";

export default function ConfirmDialog({
  open,
  title = "Please confirm",
  message = "",
  warning = "",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
  busy = false,
  requireText = false,
  requiredValue = "",
  requiredLabel = "",
  requiredPlaceholder = "",
  onConfirm,
  onCancel,
}) {
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (!open) {
      setTyped("");
    }
  }, [open]);

  const normalizedTyped = useMemo(() => typed.trim().toLowerCase(), [typed]);
  const normalizedRequired = useMemo(
    () => String(requiredValue || "").trim().toLowerCase(),
    [requiredValue]
  );
  const confirmEnabled = !requireText || (
    normalizedRequired !== "" && normalizedTyped === normalizedRequired
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <h2 id="confirm-dialog-title" className="text-lg font-black text-slate-900">
          {title}
        </h2>
        {message ? <p className="mt-2 text-sm text-slate-600">{message}</p> : null}
        {warning ? (
          <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            {warning}
          </p>
        ) : null}
        {requireText ? (
          <div className="mt-3">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {requiredLabel || `Type "${requiredValue}" to continue`}
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              placeholder={requiredPlaceholder || requiredValue}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="ui-btn ui-btn--secondary"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => onConfirm?.(typed)}
            disabled={busy || !confirmEnabled}
            className={danger ? "ui-btn ui-btn--danger" : "ui-btn ui-btn--primary"}
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
