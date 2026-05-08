export default function PosActions({
  submitting = false,
  onKotPrint,
  onDraft,
  onBillPayment,
  onBillPrint,
  showDraft = true,
  draftLabel = "Draft",
}) {
  const disabled = submitting;

  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => typeof onKotPrint === "function" && onKotPrint()}
        title={disabled ? "Unavailable right now" : "Print kitchen ticket"}
        className="customer-btn customer-btn--secondary min-h-[2.75rem] text-xs"
      >
        Print Ticket
      </button>

      {showDraft ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => typeof onDraft === "function" && onDraft()}
          title={disabled ? "Unavailable right now" : draftLabel}
          className="customer-btn customer-btn--secondary min-h-[2.75rem] text-xs"
        >
          {draftLabel}
        </button>
      ) : (
        <div />
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => typeof onBillPayment === "function" && onBillPayment()}
        title={disabled ? "Unavailable right now" : "Bill and take payment"}
        className="customer-btn customer-btn--primary min-h-[2.9rem] text-xs"
      >
        Bill & Payment
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => typeof onBillPrint === "function" && onBillPrint()}
        title={disabled ? "Unavailable right now" : "Bill and print receipt"}
        className="customer-btn customer-btn--danger min-h-[2.9rem] text-xs"
      >
        Bill & Print
      </button>
    </div>
  );
}
