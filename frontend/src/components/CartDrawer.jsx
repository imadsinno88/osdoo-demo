import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { formatCurrency, resolveCurrencyCode } from "../utils/currency";

export default function CartDrawer() {
  const { cart, subtotal } = useCart();
  const navigate = useNavigate();
  const restaurantSlug =
    cart[0]?.restaurant_slug || cart[0]?.store_slug || null;
  const currency = resolveCurrencyCode(
    cart[0]?.currency,
    cart[0]?.restaurant_currency
  );

  return (
    <aside className="w-[320px] border-l bg-white p-4">
      <h2 className="mb-4 text-xl font-bold">Cart</h2>

      {cart.length === 0 ? (
        <p className="text-sm text-gray-500">Cart is empty</p>
      ) : (
        <>
          <div className="space-y-2">
            {cart.map((item) => (
              <div key={item.id} className="rounded-xl border p-3">
                <div className="font-semibold">{item.name}</div>
                <div className="text-sm text-slate-500">
                  {formatCurrency(Number(item.price || 0), currency)} ×{" "}
                  {item.quantity}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6">
            <p className="font-bold">
              Total: {formatCurrency(Number(subtotal || 0), currency)}
            </p>

            <button
              onClick={() => navigate(`/checkout/${restaurantSlug}`)}
              className="btn-primary mt-3 w-full"
            >
              Checkout
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
