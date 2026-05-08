import { Outlet, useNavigate } from "react-router-dom";
import { logoutSession } from "../services/authService";
import { getStoredRestaurant, getStoredUser } from "../utils/authStorage";

export default function DriverLayout() {
  const navigate = useNavigate();
  const user = getStoredUser() || {};
  const restaurant = getStoredRestaurant() || null;

  async function handleLogout() {
    try {
      await logoutSession();
    } catch {
      // best-effort
    }
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              Driver
            </p>
            <h1 className="text-lg font-black text-slate-900">
              {user?.name || "Driver"}{" "}
              {restaurant?.name ? (
                <span className="text-slate-500">· {restaurant.name}</span>
              ) : null}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
