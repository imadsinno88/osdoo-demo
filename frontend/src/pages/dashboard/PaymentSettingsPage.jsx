import { useEffect, useState } from "react";
import {
  getPaymentSettings,
  savePaymentSettings,
} from "../../services/paymentSettingsService";

export default function PaymentSettingsPage() {
  const [form, setForm] = useState({
    cash: true,
    whish_money: false,
    monty_pay: false,
    montypay_enabled: false,
    montypay_webhook_secret: "",
    montypay_merchant_id: "",
    montypay_api_key: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError("");

        const data = await getPaymentSettings();

        setForm((prev) => ({
          ...prev,
          ...(data?.settings || {}),
        }));
      } catch (err) {
        console.error(err);
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load payment settings."
        );
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  function updateField(key, value) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
    setMessage("");
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setSaving(true);
      setMessage("");
      setError("");

      const res = await savePaymentSettings(form);

      setForm((prev) => ({
        ...prev,
        ...(res?.settings || {}),
      }));

      setMessage(res?.message || "Payment settings saved successfully.");
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to save payment settings."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h2 className="text-2xl font-black text-slate-900">Payment setup</h2>
        <p className="mt-3 text-sm text-slate-500">Loading payment settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 px-5 py-6 text-white sm:px-7 sm:py-7">
          <p className="text-xs font-black uppercase tracking-[0.28em] text-red-200/90">
            Payment setup
          </p>
          <h1 className="mt-2 text-2xl font-black sm:text-3xl">
            Payment gateway & checkout
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-200">
            MontyPay credentials and the “show card / enable integration”
            contract. Your basic checkout toggles also live under Settings →
            General—both UIs can change the same flags; use Save on the page
            you edit.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 px-5 py-6 sm:px-7">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <label className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-black text-slate-900">Cash</div>
                  <div className="mt-1 text-xs text-slate-500">
                    Pay on delivery / pickup
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={form.cash}
                  onChange={(e) => updateField("cash", e.target.checked)}
                />
              </div>
            </label>

            <label className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-black text-slate-900">Whish Money</div>
                  <div className="mt-1 text-xs text-slate-500">
                    Manual local transfer + proof
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={form.whish_money}
                  onChange={(e) => updateField("whish_money", e.target.checked)}
                />
              </div>
            </label>

            <label className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-black text-slate-900">Show Card Payment</div>
                  <div className="mt-1 text-xs text-slate-500">
                    Makes card appear to customers in checkout
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={form.monty_pay}
                  onChange={(e) => updateField("monty_pay", e.target.checked)}
                />
              </div>
            </label>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  MontyPay Checkout Settings
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Real card checkout will only work when both toggles are enabled:
                  show card payment + enable MontyPay integration.
                </p>
              </div>

              <label className="inline-flex items-center gap-3 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-bold text-slate-700">
                <span>Enable Integration</span>
                <input
                  type="checkbox"
                  checked={form.montypay_enabled}
                  onChange={(e) => updateField("montypay_enabled", e.target.checked)}
                />
              </label>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4">
              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Checkout Base URL
                </label>
                <input
                  type="text"
                  value={form.montypay_webhook_secret}
                  onChange={(e) =>
                    updateField("montypay_webhook_secret", e.target.value)
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                  placeholder="https://checkout.example.com OR https://checkout.example.com/api/v1/session"
                />
                <p className="mt-2 text-xs text-slate-500">
                  You can enter either the base checkout URL or the full
                  <span className="mx-1 font-bold">/api/v1/session</span>
                  endpoint. The backend normalizes both safely.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Merchant Key
                </label>
                <input
                  type="text"
                  value={form.montypay_merchant_id}
                  onChange={(e) =>
                    updateField("montypay_merchant_id", e.target.value)
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                  placeholder="Enter MontyPay merchant key"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Password
                </label>
                <input
                  type="text"
                  value={form.montypay_api_key}
                  onChange={(e) =>
                    updateField("montypay_api_key", e.target.value)
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                  placeholder="Enter MontyPay password"
                />
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
              Contract locked as:
              <span className="ml-1 font-bold">Show Card Payment = monty_pay</span>,
              <span className="ml-1 font-bold">Enable Integration = montypay_enabled</span>,
              <span className="ml-1 font-bold">Checkout Base URL = montypay_webhook_secret</span>.
            </div>
          </div>

          {message ? (
            <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
              {message}
            </div>
          ) : null}

          {error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={saving}
            className={`inline-flex items-center justify-center rounded-2xl px-5 py-3 text-sm font-extrabold text-white transition ${
              saving
                ? "cursor-not-allowed bg-slate-300"
                : "bg-slate-900 hover:-translate-y-0.5 hover:opacity-90"
            }`}
          >
            {saving ? "Saving..." : "Save Payment Settings"}
          </button>
        </form>
      </div>
    </div>
  );
}