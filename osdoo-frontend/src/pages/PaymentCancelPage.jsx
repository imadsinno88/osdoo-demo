import { Link, useLocation } from "react-router-dom";

export default function PaymentCancelPage() {
  const location = useLocation();
  const state = location.state || {};
  const stateOrder = state.order || null;
  const query = new URLSearchParams(location.search);
  const orderNumber =
    query.get("order_number") ||
    query.get("order_id") ||
    state.orderNumber ||
    stateOrder?.order_number ||
    null;
  const restaurantSlug =
    query.get("restaurant_slug") ||
    query.get("slug") ||
    state.slug ||
    state.restaurantSlug ||
    stateOrder?.restaurant_slug ||
    state.restaurant?.slug ||
    null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-10">
      <div className="mx-auto max-w-2xl rounded-[32px] border border-amber-100 bg-white p-8 text-center shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
        <p className="text-sm font-black uppercase tracking-[0.24em] text-amber-500">
          Payment cancelled
        </p>

        <h1 className="mt-3 text-3xl font-black text-slate-900">
          Payment was not completed
        </h1>

        <p className="mt-3 text-sm text-slate-500">
          You can track the order if it was created, or return to the menu and try again.
        </p>

        {orderNumber ? (
          <div className="mt-4 text-sm font-semibold text-slate-700">
            Order: {orderNumber}
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {orderNumber ? (
            <Link
              to={`/track-order/${orderNumber}`}
              className="inline-flex items-center justify-center rounded-2xl bg-slate-900 px-5 py-3 text-sm font-extrabold text-white shadow-sm"
            >
              Track Order
            </Link>
          ) : null}

          {restaurantSlug ? (
            <Link
              to={`/menu/${restaurantSlug}`}
              className="inline-flex items-center justify-center rounded-2xl bg-[#14B8A6] px-5 py-3 text-sm font-extrabold text-white shadow-sm"
            >
              Back to Menu
            </Link>
          ) : null}

          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-900 shadow-sm"
          >
            Back Home
          </Link>
        </div>
      </div>
    </div>
  );
}
