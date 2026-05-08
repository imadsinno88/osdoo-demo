import { Link, useLocation } from "react-router-dom";

const iconClass = "h-6 w-6 shrink-0 text-current";

/** Outline icons — uniform 24×24 viewBox, stroke-based */
function IconHome() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={iconClass}
      aria-hidden
    >
      <path
        d="M4.5 10.5 12 4.5l7.5 6V20a1 1 0 0 1-1 1h-4.5v-6H10v6H5.5a1 1 0 0 1-1-1v-9.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={iconClass}
      aria-hidden
    >
      <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="m16.5 16.5 4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconOrders() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={iconClass}
      aria-hidden
    >
      <path
        d="M9 5h11v14H9V5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M9 8H5v11h4V8Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M7 12h.01M7 15.5h.01"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconAccount() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={iconClass}
      aria-hidden
    >
      <circle cx="12" cy="9" r="3.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M6.5 19.25c1.125-2.75 3.4-4.25 5.5-4.25s4.375 1.5 5.5 4.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

const itemClass =
  "flex h-full flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold leading-none tracking-tight transition-colors active:opacity-80";

/**
 * Fixed mobile-only bottom navigation (Discover + pages that include this shell).
 * Home = Discover marketplace. Search /search, Orders /account/orders, Account /account.
 */
export default function DiscoverMobileBottomNav() {
  const path = useLocation().pathname;

  const homeActive =
    path === "/discover" || path === "/restaurants";
  const searchActive = path === "/search";
  const ordersActive = path.startsWith("/account/orders");
  const accountActive =
    path.startsWith("/account") && !path.startsWith("/account/orders");

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="Primary"
    >
      <div className="mx-auto grid h-[4.45rem] max-w-[1440px] grid-cols-4 justify-items-center px-2">
        <Link
          to="/discover"
          className={`${itemClass} w-full max-w-[5.5rem] ${
            homeActive ? "text-[var(--color-primary)]" : "text-slate-400"
          }`}
        >
          <IconHome />
          <span>Home</span>
        </Link>

        <Link
          to="/search"
          className={`${itemClass} w-full max-w-[5.5rem] ${
            searchActive ? "text-[var(--color-primary)]" : "text-slate-400"
          }`}
        >
          <IconSearch />
          <span>Search</span>
        </Link>

        <Link
          to="/account/orders"
          className={`${itemClass} w-full max-w-[5.5rem] ${
            ordersActive ? "text-[var(--color-primary)]" : "text-slate-400"
          }`}
        >
          <IconOrders />
          <span>Orders</span>
        </Link>

        <Link
          to="/account"
          className={`${itemClass} w-full max-w-[5.5rem] ${
            accountActive ? "text-[var(--color-primary)]" : "text-slate-400"
          }`}
        >
          <IconAccount />
          <span>Account</span>
        </Link>
      </div>
    </nav>
  );
}
