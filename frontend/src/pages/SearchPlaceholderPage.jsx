import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import CustomerMobileShell from "../layouts/CustomerMobileShell";
import { usePlatformBranding } from "../hooks/usePlatformBranding";

const STORAGE_KEY = "osdoo_marketplace_recent_searches";
const MAX_RECENT = 8;

function loadRecent() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === "string") : [];
  } catch {
    return [];
  }
}

function saveRecent(term) {
  const t = String(term || "").trim();
  if (!t) return;
  try {
    const prev = loadRecent().filter((x) => x.toLowerCase() !== t.toLowerCase());
    const next = [t, ...prev].slice(0, MAX_RECENT);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

/**
 * Search entry: navigates to Discover with ?q= (RestaurantsPage reads it).
 * Recent searches are stored locally only — no backend.
 */
export default function SearchPlaceholderPage() {
  const navigate = useNavigate();
  const { platformName } = usePlatformBranding();
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState(() => loadRecent());

  useEffect(() => {
    setRecent(loadRecent());
  }, []);

  const goDiscover = useCallback(
    (raw) => {
      const q = String(raw ?? query).trim();
      if (!q) return;
      saveRecent(q);
      setRecent(loadRecent());
      navigate(`/discover?q=${encodeURIComponent(q)}`);
    },
    [navigate, query]
  );

  const hint = useMemo(
    () => "Search restaurants, grocery, and shops — opens Discover with your query.",
    []
  );

  return (
    <CustomerMobileShell>
      <div className="mx-auto max-w-lg px-4 py-6">
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
          Search
        </p>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900">
          Find on {platformName}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{hint}</p>

        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            goDiscover(query);
          }}
        >
          <label className="sr-only" htmlFor="marketplace-search-field">
            Search marketplace
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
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
            </span>
            <input
              id="marketplace-search-field"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Restaurants, grocery, shops…"
              className="w-full rounded-xl border border-slate-200 bg-white py-3.5 pl-12 pr-4 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[color:var(--color-primary)]/15"
              autoComplete="off"
            />
          </div>
          <button
            type="submit"
            className="mt-4 w-full rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
          >
            Search Discover
          </button>
        </form>

        {recent.length > 0 ? (
          <div className="mt-10">
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
              Recent
            </p>
            <ul className="mt-3 space-y-2">
              {recent.map((term) => (
                <li key={term}>
                  <button
                    type="button"
                    onClick={() => goDiscover(term)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-300"
                  >
                    <span className="truncate">{term}</span>
                    <span className="text-slate-400" aria-hidden>
                      →
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </CustomerMobileShell>
  );
}

