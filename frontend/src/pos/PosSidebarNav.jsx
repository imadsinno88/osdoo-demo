import { useCallback } from "react";

const iconClass = "h-5 w-5";

function IconPos() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 8h10M7 12h6" strokeLinecap="round" />
    </svg>
  );
}

function IconUsers() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M16 11a3 3 0 1 0-3-3 3 3 0 0 0 3 3z" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M3 20.5a6.5 6.5 0 0 1 12 0M17 11a3 3 0 1 0-3-3M21 20.5a4.5 4.5 0 0 0-6-4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconDrafts() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M6 4h7l5 5v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
      <path d="M13 4v4h4" />
    </svg>
  );
}

function IconTable() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="3" y="6" width="18" height="12" rx="1" />
      <path d="M3 10h18M8 6v12" strokeLinecap="round" />
    </svg>
  );
}

function IconSettings() {
  return (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992.003.085.003.17 0 .255-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z"
      />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function NavButton({ active, highlight, onClick, label, children, title, badge }) {
  const n = Number(badge);
  const showBadge = Number.isFinite(n) && n > 0;
  return (
    <div className="relative w-full">
      {showBadge ? (
        <span className="absolute -right-0.5 -top-0.5 z-10 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-primary)] px-0.5 text-[8px] font-black leading-none text-white">
          {n > 9 ? "9+" : n}
        </span>
      ) : null}
      {/* Pulse ring shown when delivery mode active and no customer selected */}
      {highlight ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-lg ring-2 ring-amber-400 ring-offset-1 animate-pulse"
        />
      ) : null}
      <button
        type="button"
        title={title || label}
        onClick={onClick}
        className={`flex w-full flex-col items-center gap-0.5 rounded-lg px-1.5 py-2 text-center transition ${
          active
            ? "bg-red-50 text-[var(--color-primary)] ring-1 ring-red-200/80"
            : highlight
            ? "bg-amber-50 text-amber-700 hover:bg-amber-100"
            : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
        }`}
      >
        {children}
        <span className="max-w-[4.5rem] text-[9px] font-bold leading-tight tracking-tight">
          {label}
        </span>
      </button>
    </div>
  );
}

export default function PosSidebarNav({
  activeTab = "pos",
  onTabChange,
  customerPanelOpen = false,
  onOpenCustomerPanel,
  onCreateCustomer,
  showQrOrders = true,
  showDraftList = true,
  showTableOrder = true,
  submitting = false,
  qrNewCount = 0,
  highlightCustomers = false,
}) {
  const go = useCallback(
    (id) => {
      if (submitting) return;
      onTabChange?.(id);
    },
    [onTabChange, submitting]
  );

  return (
    <aside className="flex w-[84px] shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex flex-1 flex-col items-stretch gap-0.5 p-1.5">
        <button
          type="button"
          title="Add customer"
          onClick={() => onCreateCustomer?.()}
          disabled={submitting}
          className="mb-1 flex w-full flex-col items-center gap-0.5 rounded-lg border-2 border-dashed border-slate-200 bg-slate-50/80 py-2 text-slate-600 transition hover:border-[color:var(--color-primary)]/40 hover:bg-red-50/50 hover:text-[var(--color-secondary)] disabled:opacity-50"
        >
          <span className="text-lg font-black leading-none">+</span>
          <span className="text-[9px] font-bold leading-tight">Customer</span>
        </button>

        <NavButton
          label="POS"
          title="Point of sale"
          active={activeTab === "pos" && !customerPanelOpen}
          onClick={() => {
            onOpenCustomerPanel?.(false);
            go("pos");
          }}
        >
          <IconPos />
        </NavButton>

        <NavButton
          label="Customers"
          title="Search & attach customer"
          active={customerPanelOpen}
          highlight={highlightCustomers && !customerPanelOpen}
          onClick={() => {
            onOpenCustomerPanel?.(true);
            go("pos");
          }}
        >
          <IconUsers />
        </NavButton>

        {showDraftList ? (
          <NavButton
            label="Drafts"
            title="Draft orders"
            active={activeTab === "draft" && !customerPanelOpen}
            onClick={() => {
              onOpenCustomerPanel?.(false);
              go("draft");
            }}
          >
            <IconDrafts />
          </NavButton>
        ) : null}

        {showTableOrder ? (
          <NavButton
            label="Tables"
            title="Table orders"
            active={activeTab === "table" && !customerPanelOpen}
            onClick={() => {
              onOpenCustomerPanel?.(false);
              go("table");
            }}
          >
            <IconTable />
          </NavButton>
        ) : null}

        {showQrOrders ? (
          <NavButton
            label="QR"
            title="QR menu orders"
            badge={qrNewCount}
            active={activeTab === "qr" && !customerPanelOpen}
            onClick={() => {
              onOpenCustomerPanel?.(false);
              go("qr");
            }}
          >
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <path d="M14 14h2v2h-2v-2zM18 18h-2M18 14h-2" strokeLinecap="round" />
            </svg>
          </NavButton>
        ) : null}

        <div className="mt-auto border-t border-slate-100 pt-1.5">
          <NavButton
            label="Settings"
            title="POS & receipt settings"
            active={activeTab === "settings" && !customerPanelOpen}
            onClick={() => {
              onOpenCustomerPanel?.(false);
              go("settings");
            }}
          >
            <IconSettings />
          </NavButton>
        </div>
      </div>
    </aside>
  );
}


