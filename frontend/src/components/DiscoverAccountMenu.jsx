import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ensureRestoredSession, logoutSession } from "../services/authService";
import { getStoredToken, getStoredUser } from "../utils/authStorage";

function normalizeRole(role) {
  return String(role || "")
    .toLowerCase()
    .replace(/-/g, "_");
}

/** Compact circle-user icon for the marketplace header */
function IconUserRound() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-[15px] w-[15px] text-slate-600"
      aria-hidden
    >
      <path
        d="M12 12a3.25 3.25 0 1 0-3.25-3.25A3.25 3.25 0 0 0 12 12Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 19.25c1-2.75 3.5-4.5 6.5-4.5s5.5 1.75 6.5 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

/**
 * Marketplace header account entry. Uses the same session as the rest of the app
 * (HttpOnly cookie + /api/me). Customer actions are shown only for role=customer.
 * Owner/admin get a single link to their console — not customer account items.
 */
export default function DiscoverAccountMenu() {
  const initialUser = getStoredUser();
  const hasAuthHint = Boolean(initialUser || getStoredToken());
  const navigate = useNavigate();
  const [user, setUser] = useState(initialUser);
  const [sessionReady, setSessionReady] = useState(false);
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const mountedRef = useRef(true);
  const restoreStartedRef = useRef(false);

  const restoreSession = useCallback(async () => {
    if (restoreStartedRef.current) return;

    restoreStartedRef.current = true;

    try {
      const session = await ensureRestoredSession();
      if (mountedRef.current) {
        setUser(session?.user || null);
      }
    } catch {
      if (mountedRef.current) {
        setUser(null);
      }
    } finally {
      if (mountedRef.current) {
        setSessionReady(true);
      }
    }
  }, []);

  useEffect(() => {
    if (hasAuthHint) {
      restoreSession();
    }

    return () => {
      mountedRef.current = false;
    };
  }, [hasAuthHint, restoreSession]);

  useEffect(() => {
    if (open && !sessionReady) {
      restoreSession();
    }
  }, [open, sessionReady, restoreSession]);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;

    function onDocMouseDown(e) {
      const el = rootRef.current;
      if (el && !el.contains(e.target)) close();
    }

    function onKey(e) {
      if (e.key === "Escape") close();
    }

    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const role = normalizeRole(user?.role);
  const isCustomer = role === "customer";
  const isOwner = role === "owner";
  const isAdmin = role === "admin" || role === "super_admin";

  async function handleLogout() {
    close();
    await logoutSession();
    setUser(null);
    navigate("/discover", { replace: true });
  }

  const triggerLabel =
    !sessionReady || !user
      ? "Account menu"
      : isCustomer
        ? "My account menu"
        : isOwner
          ? "Business account menu"
          : isAdmin
            ? "Admin menu"
            : "Account menu";

  return (
    <div className="relative shrink-0" ref={rootRef}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={triggerLabel}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-slate-300 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
      >
        <IconUserRound />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-[min(100vw-2rem,16rem)] rounded-2xl border border-slate-200/90 bg-white py-1.5 shadow-[0_16px_48px_rgba(15,23,42,0.12)]"
        >
          {!sessionReady ? (
            <p className="px-4 py-3 text-xs text-slate-500">Loading…</p>
          ) : !user ? (
            <>
              <Link
                role="menuitem"
                to="/login/customer"
                state={{ from: "/discover" }}
                onClick={close}
                className="block px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                Sign in
              </Link>
              <Link
                role="menuitem"
                to="/register/customer"
                onClick={close}
                className="block px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                Create account
              </Link>
            </>
          ) : isCustomer ? (
            <>
              <Link
                role="menuitem"
                to="/account/profile"
                onClick={close}
                className="block px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                My account
              </Link>
              <Link
                role="menuitem"
                to="/account/orders"
                onClick={close}
                className="block px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                My orders
              </Link>
              <Link
                role="menuitem"
                to="/account/addresses"
                onClick={close}
                className="block px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                My addresses
              </Link>
              <div className="my-1 border-t border-slate-100" />
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="w-full px-4 py-2.5 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Log out
              </button>
            </>
          ) : isOwner ? (
            <Link
              role="menuitem"
              to="/dashboard"
              onClick={close}
              className="block px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              Business dashboard
            </Link>
          ) : isAdmin ? (
            <Link
              role="menuitem"
              to="/admin"
              onClick={close}
              className="block px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              Admin console
            </Link>
          ) : (
            <>
              <p className="px-4 py-2 text-xs text-slate-500">
                Signed in with a non-customer role.
              </p>
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="w-full px-4 py-2.5 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Log out
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

