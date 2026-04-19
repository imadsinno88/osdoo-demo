import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import VerifiedBadge from "../components/VerifiedBadge";
import { usePlatformBranding } from "../hooks/usePlatformBranding";

function getImage(restaurant) {
  return restaurant?.logo || restaurant?.logo_url || restaurant?.image || null;
}

function getCoverImage(restaurant) {
  return restaurant?.cover_image || restaurant?.cover || null;
}

function getInitial(name) {
  return (name || "R").charAt(0).toUpperCase();
}

function normalizeRestaurantsResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.restaurants)) return payload.restaurants;
  if (Array.isArray(payload?.data?.restaurants)) return payload.data.restaurants;
  return [];
}

function parseTimeToMinutes(value) {
  const match = String(value || "").match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function getRestaurantLocalMinutes(restaurant, date = new Date()) {
  const timezone =
    restaurant?.timezone ||
    restaurant?.time_zone ||
    restaurant?.restaurant_timezone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone;

  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: timezone,
    }).formatToParts(date);

    const hours = Number(parts.find((part) => part.type === "hour")?.value);
    const minutes = Number(parts.find((part) => part.type === "minute")?.value);

    if (Number.isFinite(hours) && Number.isFinite(minutes)) {
      return hours * 60 + minutes;
    }
  } catch (error) {
    console.warn("Failed to resolve restaurant local time:", error);
  }

  return date.getHours() * 60 + date.getMinutes();
}

function getEffectiveRestaurantOpenState(restaurant, now = new Date()) {
  const openingMinutes = parseTimeToMinutes(restaurant?.opening_time);
  const closingMinutes = parseTimeToMinutes(restaurant?.closing_time);

  if (openingMinutes == null || closingMinutes == null) {
    return Boolean(restaurant?.is_open_now);
  }

  const currentMinutes = getRestaurantLocalMinutes(restaurant, now);

  if (openingMinutes === closingMinutes) return true;

  if (openingMinutes < closingMinutes) {
    return currentMinutes >= openingMinutes && currentMinutes <= closingMinutes;
  }

  return currentMinutes >= openingMinutes || currentMinutes <= closingMinutes;
}

export default function RestaurantsPage() {
  const { platformName } = usePlatformBranding();
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [scheduleNow, setScheduleNow] = useState(() => Date.now());

  async function loadRestaurants() {
    try {
      setLoading(true);
      setError("");

      const res = await api.get("/public/restaurants");
      setRestaurants(normalizeRestaurantsResponse(res?.data));
    } catch (err) {
      console.error("Failed to load restaurants:", err);
      setRestaurants([]);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load restaurants."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRestaurants();
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setScheduleNow(Date.now());
    }, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  const filteredRestaurants = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const now = new Date(scheduleNow);

    return restaurants.filter((restaurant) => {
      const isOpen = getEffectiveRestaurantOpenState(restaurant, now);

      const matchesStatus =
        statusFilter === "all"
          ? true
          : statusFilter === "open"
          ? isOpen
          : !isOpen;

      if (!query) return matchesStatus;

      const name = String(restaurant?.name || "").toLowerCase();
      const description = String(restaurant?.description || "").toLowerCase();
      const city = String(restaurant?.city || "").toLowerCase();

      const matchesSearch =
        name.includes(query) ||
        description.includes(query) ||
        city.includes(query);

      return matchesStatus && matchesSearch;
    });
  }, [restaurants, searchTerm, statusFilter, scheduleNow]);

  const stats = useMemo(() => {
    const now = new Date(scheduleNow);
    const total = restaurants.length;
    const open = restaurants.filter((r) =>
      getEffectiveRestaurantOpenState(r, now)
    ).length;
    const closed = total - open;
    const verified = restaurants.filter((r) =>
      Boolean(r?.is_verified || r?.verified)
    ).length;

    return { total, open, closed, verified };
  }, [restaurants, scheduleNow]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] p-4">
        <div className="mx-auto max-w-7xl animate-pulse space-y-5">
          <div className="h-48 rounded-[32px] bg-white" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="h-28 rounded-[28px] bg-white" />
            <div className="h-28 rounded-[28px] bg-white" />
            <div className="h-28 rounded-[28px] bg-white" />
            <div className="h-28 rounded-[28px] bg-white" />
          </div>
          <div className="h-24 rounded-[28px] bg-white" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <div className="h-80 rounded-[28px] bg-white" />
            <div className="h-80 rounded-[28px] bg-white" />
            <div className="h-80 rounded-[28px] bg-white" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-6">
        {/* HERO */}
        <div className="rounded-[36px] border border-slate-200 bg-white p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.06fr_0.94fr] lg:items-center">
            <div className="max-w-3xl">
              <div className="mb-4 flex flex-wrap gap-2">
                <span className="inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-teal-700">
                  Marketplace
                </span>
                <span className="inline-flex items-center rounded-full bg-orange-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[#F97360]">
                  Live Restaurants
                </span>
              </div>

              <h1 className="text-4xl font-black leading-tight text-slate-900 sm:text-5xl">
                Discover restaurants with a cleaner ordering experience
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-8 text-slate-500">
                Browse available restaurants, open real menus, and move directly
                into a premium ordering flow powered by {platformName}.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a
                  href="#restaurants-grid"
                  className="inline-flex items-center justify-center rounded-2xl bg-[#14B8A6] px-6 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)] transition hover:-translate-y-0.5 hover:bg-[#0f9f90]"
                >
                  Browse Restaurants
                </a>

                <Link
                  to="/"
                  className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-500 hover:text-teal-700"
                >
                  Back to Home
                </Link>
              </div>
            </div>

            <div className="rounded-[32px] border border-slate-200 bg-gradient-to-br from-[#ECFEFF] via-white to-[#FFF1EE] p-4 shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-[24px] border border-white bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Total
                  </p>
                  <p className="mt-2 text-3xl font-black text-slate-900">
                    {stats.total}
                  </p>
                </div>

                <div className="rounded-[24px] border border-white bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Open
                  </p>
                  <p className="mt-2 text-3xl font-black text-emerald-600">
                    {stats.open}
                  </p>
                </div>

                <div className="rounded-[24px] border border-white bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Closed
                  </p>
                  <p className="mt-2 text-3xl font-black text-amber-600">
                    {stats.closed}
                  </p>
                </div>

                <div className="rounded-[24px] border border-white bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    Verified
                  </p>
                  <p className="mt-2 text-3xl font-black text-teal-700">
                    {stats.verified}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FILTERS */}
        <div className="mt-6 rounded-[28px] border border-slate-200 bg-white p-4 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.3fr_0.7fr]">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by restaurant name, city, or description"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
            >
              <option value="all">All restaurants</option>
              <option value="open">Open now</option>
              <option value="closed">Closed now</option>
            </select>
          </div>
        </div>

        {error ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {error}
          </div>
        ) : null}

        {/* GRID */}
        {filteredRestaurants.length > 0 ? (
          <div
            id="restaurants-grid"
            className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
          >
            {filteredRestaurants.map((restaurant) => {
              const image = getImage(restaurant);
              const coverImage = getCoverImage(restaurant);
              const isVerified = Boolean(
                restaurant?.is_verified || restaurant?.verified
              );
              const isOpen = getEffectiveRestaurantOpenState(
                restaurant,
                new Date(scheduleNow)
              );

              return (
                <Link
                  key={restaurant.id}
                  to={`/menu/${restaurant.slug}`}
                  className="group overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.06)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_20px_60px_rgba(15,23,42,0.10)]"
                >
                  <div className="relative h-52 overflow-hidden bg-gradient-to-br from-[#ECFEFF] via-white to-[#FFF1EE]">
                    {coverImage ? (
                      <img
                        src={coverImage}
                        alt={restaurant.name}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-4xl font-black text-slate-400">
                        {getInitial(restaurant.name)}
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/10 to-transparent" />

                    <div className="absolute bottom-4 left-4 flex items-center gap-3">
                      <div className="h-16 w-16 overflow-hidden rounded-2xl border border-white/70 bg-white shadow-lg">
                        {image ? (
                          <img
                            src={image}
                            alt={`${restaurant.name} logo`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-2xl font-black text-slate-500">
                            {getInitial(restaurant.name)}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-lg font-black text-white">
                            {restaurant.name}
                          </h3>
                          {isVerified && <VerifiedBadge size={16} />}
                        </div>
                        <p className="mt-1 text-xs font-semibold text-white/75">
                          {restaurant.city || "Local"}
                        </p>
                      </div>
                    </div>

                    <div className="absolute right-4 top-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          isOpen
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {isOpen ? "Open" : "Closed"}
                      </span>
                    </div>
                  </div>

                  <div className="p-5">
                    <p className="mt-2 line-clamp-2 min-h-[48px] text-sm leading-6 text-slate-500">
                      {restaurant.description ||
                        "Fresh menu, fast service, and a modern ordering experience."}
                    </p>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 border border-slate-200">
                        {restaurant.city || "Local"}
                      </span>

                      <span className="text-sm font-extrabold text-teal-700 transition group-hover:text-[#0f9f90]">
                        {isOpen ? "Open Menu" : "View Menu"} →
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="mt-10 rounded-[28px] border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-sm">
            <h3 className="text-lg font-black text-slate-900">
              No restaurants found
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Try changing the search or filter, or come back later for more
              restaurants.
            </p>

            <button
              type="button"
              onClick={loadRestaurants}
              className="mt-5 inline-flex items-center justify-center rounded-2xl bg-[#14B8A6] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)] transition hover:-translate-y-0.5 hover:bg-[#0f9f90]"
            >
              Reload
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
