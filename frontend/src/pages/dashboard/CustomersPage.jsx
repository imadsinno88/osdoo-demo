import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  exportCustomers,
  getCustomerDetails,
  getCustomers,
  updateCustomer,
} from "../../services/customerService";
import { getStoredRestaurant } from "../../utils/authStorage";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";
import {
  customersSummaryStatCopy,
  getOwnerDashboardCopy,
} from "../../utils/ownerDashboardCopy";
import { hasFeature } from "../../utils/planAccess";
import {
  customerValueSnapshotLabel,
  isRepeatCustomer,
  matchesSegmentFilter,
  orderCount,
} from "../../utils/customerSegmentRules";

function formatMoney(value, currency) {
  return formatCurrency(Number(value || 0), currency);
}

function formatDate(value) {
  if (!value) return "--";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

function normalizePhoneForWhatsApp(phone) {
  const raw = String(phone || "").replace(/[^\d+]/g, "");
  if (!raw) return "";

  if (raw.startsWith("+")) {
    return raw.replace(/\+/g, "");
  }

  if (raw.startsWith("00")) {
    return raw.slice(2);
  }

  if (raw.startsWith("0")) {
    return `961${raw.slice(1)}`;
  }

  return raw;
}

function buildWhatsAppLink(phone, customerName) {
  const normalized = normalizePhoneForWhatsApp(phone);
  if (!normalized) return null;

  const text = `Hello ${customerName || ""}`.trim();
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

function StatCard({ title, value, tone = "default", subtitle = "" }) {
  const toneClass =
    tone === "teal"
      ? "border-red-200 bg-red-50 text-red-700"
      : tone === "cyan"
      ? "border-cyan-200 bg-cyan-50 text-cyan-700"
      : tone === "amber"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : "border-slate-200 bg-white text-slate-900";

  return (
    <div className={`rounded-3xl border p-5 shadow-sm ${toneClass}`}>
      <div className="text-xs font-semibold uppercase tracking-wide opacity-80">
        {title}
      </div>
      <div className="mt-2 text-3xl font-extrabold">{value}</div>
      {subtitle ? (
        <div className="mt-2 text-sm opacity-80">{subtitle}</div>
      ) : null}
    </div>
  );
}

function MetricTile({ label, value, accent = "slate" }) {
  const accentMap = {
    slate: "border-slate-200 bg-slate-50 text-slate-900",
    teal: "border-red-200 bg-red-50 text-red-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
  };

  return (
    <div
      className={`rounded-[22px] border px-4 py-4 shadow-sm ${
        accentMap[accent] || accentMap.slate
      }`}
    >
      <div className="text-[11px] font-bold uppercase tracking-[0.18em] opacity-70">
        {label}
      </div>
      <div className="mt-2 text-2xl font-extrabold">{value}</div>
    </div>
  );
}

function TagsInput({ value, onChange }) {
  const [input, setInput] = useState("");

  function addTag() {
    const cleaned = input.trim();
    if (!cleaned) return;
    if (value.includes(cleaned)) {
      setInput("");
      return;
    }

    onChange([...value, cleaned].slice(0, 10));
    setInput("");
  }

  function removeTag(tag) {
    onChange(value.filter((item) => item !== tag));
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag();
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"
          >
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="text-red-700/80 hover:text-red-900"
            >
              ×
            </button>
          </span>
        ))}
      </div>

      <div className="flex gap-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Add tag and press Enter"
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
        />

        <button
          type="button"
          onClick={addTag}
          className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
        >
          Add
        </button>
      </div>
    </div>
  );
}

function SegmentButton({ active, children, onClick, title: buttonTitle }) {
  return (
    <button
      type="button"
      title={buttonTitle}
      onClick={onClick}
      className={`rounded-2xl px-4 py-2.5 text-sm font-extrabold transition ${
        active
          ? "bg-[var(--color-primary)] text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)]"
          : "border border-slate-200 bg-white text-slate-700 hover:-translate-y-0.5"
      }`}
    >
      {children}
    </button>
  );
}

function CustomerDetailsModal({
  open,
  onClose,
  loading,
  customer,
  orders,
  onSave,
  saving,
}) {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
    email: "",
    notes: "",
    tags: [],
  });

  useEffect(() => {
    setForm({
      name: customer?.name || "",
      phone: customer?.phone || "",
      address: customer?.address || "",
      email: customer?.email || "",
      notes: customer?.notes || "",
      tags: Array.isArray(customer?.tags) ? customer.tags : [],
    });
  }, [customer]);

  if (!open) return null;

  const whatsappLink = buildWhatsAppLink(form.phone, form.name);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md">
      <div className="flex min-h-screen items-center justify-center p-4 sm:p-6">
        <div className="relative w-full max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-white shadow-[0_40px_120px_rgba(15,23,42,0.35)]">
          <div className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xl">
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 px-5 py-5 text-white sm:px-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-black uppercase tracking-[0.22em] text-red-200/90">
                    Customer Intelligence
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <h2 className="truncate text-2xl font-black sm:text-3xl">
                      {loading
                        ? "Loading customer..."
                        : customer?.name || "Guest Customer"}
                    </h2>

                    {!loading && isRepeatCustomer(customer) ? (
                      <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-red-100 backdrop-blur">
                        Repeat Customer
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-2 max-w-2xl text-sm text-slate-200">
                    Edit the customer profile, add internal notes, set tags, and
                    contact them instantly on WhatsApp.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {whatsappLink ? (
                    <a
                      href={whatsappLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 items-center justify-center rounded-2xl border border-white/10 bg-[#25D366] px-4 text-sm font-extrabold text-white transition hover:opacity-90"
                    >
                      WhatsApp
                    </a>
                  ) : null}

                  <button
                    onClick={onClose}
                    className="inline-flex h-11 min-w-[88px] items-center justify-center rounded-2xl border border-white/10 bg-white/10 px-4 text-sm font-extrabold text-white backdrop-blur transition hover:bg-white/15"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="max-h-[78vh] overflow-y-auto bg-[#F8FAFC] px-5 py-5 sm:px-6 sm:py-6">
            {loading ? (
              <div className="space-y-4">
                <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="h-4 w-40 rounded bg-slate-200" />
                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="h-20 rounded-2xl bg-slate-100" />
                    <div className="h-20 rounded-2xl bg-slate-100" />
                    <div className="h-20 rounded-2xl bg-slate-100 sm:col-span-2" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.05fr,0.95fr]">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_16px_45px_rgba(15,23,42,0.06)]">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">
                          Customer Profile
                        </p>
                        <h3 className="mt-2 text-lg font-black text-slate-900">
                          Manual edit
                        </h3>
                      </div>

                      <div className="rounded-full border border-red-100 bg-red-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-red-700">
                        Editable
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={form.name}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, name: e.target.value }))
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                          Phone
                        </label>
                        <input
                          type="text"
                          value={form.phone}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, phone: e.target.value }))
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                          Email
                        </label>
                        <input
                          type="email"
                          value={form.email}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, email: e.target.value }))
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                          Last Order
                        </label>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900">
                          {formatDate(customer?.last_order_at)}
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                          Address
                        </label>
                        <input
                          type="text"
                          value={form.address}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, address: e.target.value }))
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                          Internal Notes
                        </label>
                        <textarea
                          rows={4}
                          value={form.notes}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, notes: e.target.value }))
                          }
                          placeholder="Example: VIP customer, prefers quick delivery, usually orders on weekends..."
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                          Tags
                        </label>
                        <TagsInput
                          value={form.tags}
                          onChange={(tags) =>
                            setForm((prev) => ({ ...prev, tags }))
                          }
                        />
                      </div>

                      <div className="sm:col-span-2 flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => onSave(form)}
                          disabled={saving}
                          className={`inline-flex items-center justify-center rounded-2xl px-5 py-3 text-sm font-extrabold text-white shadow-sm transition ${
                            saving
                              ? "cursor-not-allowed bg-slate-300"
                              : "bg-slate-900 hover:-translate-y-0.5 hover:opacity-90"
                          }`}
                        >
                          {saving ? "Saving..." : "Save Customer"}
                        </button>

                        {whatsappLink ? (
                          <a
                            href={whatsappLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center rounded-2xl border border-[#25D366]/20 bg-[#25D366]/10 px-5 py-3 text-sm font-extrabold text-[#1f9d4f] transition hover:-translate-y-0.5"
                          >
                            Open WhatsApp
                          </a>
                        ) : (
                          <div className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-500">
                            No valid phone for WhatsApp
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_16px_45px_rgba(15,23,42,0.06)]">
                    <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">
                      Customer Metrics
                    </p>
                    <h3 className="mt-2 text-lg font-black text-slate-900">
                      Performance snapshot
                    </h3>

                    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <MetricTile
                        label="Orders"
                        value={orderCount(customer)}
                        accent="slate"
                      />
                      <MetricTile
                        label="Total Spent"
                        value={formatMoney(
                          customer?.total_spent ?? 0,
                          resolveCurrencyCode(customer?.currency)
                        )}
                        accent="amber"
                      />
                      <div className="sm:col-span-2">
                        <div className="rounded-[22px] border border-red-200 bg-red-50 px-4 py-4 shadow-sm">
                          <div className="text-[11px] font-black uppercase tracking-[0.18em] text-red-700/80">
                            Customer Value
                          </div>
                          <div className="mt-2 text-sm font-bold text-red-800">
                            {customerValueSnapshotLabel(customer)}
                          </div>
                          <div className="mt-2 text-xs font-semibold text-red-700/80">
                            This section becomes more valuable later for loyalty,
                            offers, segmentation, and campaigns.
                          </div>
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-4">
                          <div className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                            Active Tags
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {Array.isArray(form.tags) && form.tags.length > 0 ? (
                              form.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full border border-red-200 bg-white px-3 py-1 text-xs font-bold text-red-700"
                                >
                                  {tag}
                                </span>
                              ))
                            ) : (
                              <span className="text-sm font-semibold text-slate-500">
                                No tags yet.
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_16px_45px_rgba(15,23,42,0.06)]">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">
                        Recent Orders
                      </p>
                      <h3 className="mt-2 text-lg font-black text-slate-900">
                        Latest order activity
                      </h3>
                    </div>

                    <div className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.16em] text-slate-600">
                      {orders.length} order{orders.length !== 1 ? "s" : ""}
                    </div>
                  </div>

                  {orders.length === 0 ? (
                    <div className="mt-5 rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                      No recent orders found for this customer.
                    </div>
                  ) : (
                    <div className="mt-5 space-y-3">
                      {orders.map((order) => (
                        <div
                          key={order.id}
                          className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 shadow-sm transition hover:border-slate-300 hover:bg-white"
                        >
                          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-base font-black text-slate-900">
                                  {order.order_number || `Order #${order.id}`}
                                </h4>

                                <span className="rounded-full bg-white px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-slate-700 shadow-sm">
                                  {order.status || "--"}
                                </span>
                              </div>

                              <p className="mt-2 text-sm text-slate-500">
                                {formatDate(order.created_at)}
                              </p>

                              <div className="mt-3 flex flex-wrap gap-2">
                                <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
                                  {order.delivery_type || "--"}
                                </span>
                                <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
                                  {order.payment_method || "--"}
                                </span>
                                <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
                                  Payment: {order.payment_status || "--"}
                                </span>
                              </div>
                            </div>

                            <div className="text-right">
                              <div className="text-xl font-black text-slate-900">
                                {formatMoney(
                                  order.total,
                                  resolveCurrencyCode(
                                    order.currency,
                                    summary.currency
                                  )
                                )}
                              </div>
                              <div className="mt-1 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                                Order total
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CustomersPage() {
  const restaurant = getStoredRestaurant();
  const businessCopy = getOwnerDashboardCopy(restaurant);
  const canExportCustomers = hasFeature(restaurant || {}, "customers_export");
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState({
    currency: null,
    total_customers: 0,
    repeat_customers: 0,
    customers_with_phone: 0,
    total_customer_revenue: 0,
  });

  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [segment, setSegment] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedOrders, setSelectedOrders] = useState([]);

  async function loadCustomers({ silent = false, searchValue = search } = {}) {
    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const data = await getCustomers(searchValue);
      setCustomers(data.customers || []);
      setSummary(
        data.summary || {
          currency: null,
          total_customers: 0,
          repeat_customers: 0,
          customers_with_phone: 0,
          total_customer_revenue: 0,
        }
      );
    } catch (err) {
      console.error("Failed to load customers:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load customers."
      );
      setCustomers([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadCustomers();
  }, []);

  async function openCustomerDetails(customerId) {
    try {
      setDetailsLoading(true);
      setSelectedCustomer({});
      setSelectedOrders([]);

      const data = await getCustomerDetails(customerId);
      setSelectedCustomer(data.customer || null);
      setSelectedOrders(data.orders || []);
    } catch (err) {
      console.error("Failed to load customer details:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load customer details."
      );
      setSelectedCustomer(null);
      setSelectedOrders([]);
    } finally {
      setDetailsLoading(false);
    }
  }

  async function handleSaveCustomer(form) {
    if (!selectedCustomer?.id) return;

    try {
      setSavingCustomer(true);
      setError("");

      const data = await updateCustomer(selectedCustomer.id, {
        name: form.name,
        phone: form.phone,
        address: form.address,
        email: form.email,
        notes: form.notes,
        tags: form.tags,
      });

      setSelectedCustomer(data.customer || null);
      await loadCustomers({ silent: true, searchValue: search });
    } catch (err) {
      console.error("Failed to save customer:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to save customer."
      );
    } finally {
      setSavingCustomer(false);
    }
  }

  async function handleExport() {
    const r = getStoredRestaurant();
    if (!hasFeature(r || {}, "customers_export")) {
      return;
    }
    try {
      setExporting(true);
      await exportCustomers(filteredCustomers);
    } catch (err) {
      console.error("Failed to export customers:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to export customers."
      );
    } finally {
      setExporting(false);
    }
  }

  function handleCopyWhatsAppList() {
    const r = getStoredRestaurant();
    if (!hasFeature(r || {}, "customers_export")) {
      return;
    }
    const phones = filteredCustomers
      .map((customer) => normalizePhoneForWhatsApp(customer.phone))
      .filter(Boolean)
      .join(",");

    if (!phones) {
      setError("No valid phone numbers in this segment.");
      setNotice("");
      return;
    }

    navigator.clipboard
      .writeText(phones)
      .then(() => {
        setNotice("WhatsApp list copied.");
        setError("");
      })
      .catch(() => {
        setError("Failed to copy WhatsApp list.");
        setNotice("");
      });
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    setSearch(searchInput);
    loadCustomers({ searchValue: searchInput });
  }

  function handleClearSearch() {
    setSearch("");
    setSearchInput("");
    loadCustomers({ searchValue: "" });
  }

  const filteredCustomers = useMemo(() => {
    return customers.filter((customer) =>
      matchesSegmentFilter(segment, customer)
    );
  }, [customers, segment]);

  const bestCustomers = useMemo(() => {
    return [...customers]
      .sort((a, b) => Number(b.total_spent || 0) - Number(a.total_spent || 0))
      .slice(0, 5);
  }, [customers]);

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">Customers</h2>
        <p className="mt-3 text-sm text-slate-500">Loading customers...</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Customers</h2>
            <p className="mt-2 text-sm text-slate-500">
              {businessCopy.customersHero}
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadCustomers({ silent: true })}
            disabled={refreshing}
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
          >
            {refreshing ? "Refreshing..." : "Refresh Customers"}
          </button>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}
        {notice ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {notice}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Customers"
            value={summary.total_customers}
            subtitle={businessCopy.uniqueCustomersSubtitle}
          />

          <StatCard
            title={customersSummaryStatCopy.returningTitle}
            value={summary.repeat_customers}
            tone="teal"
            subtitle={customersSummaryStatCopy.returningSubtitle}
          />

          <StatCard
            title="Customers with Phone"
            value={summary.customers_with_phone}
            tone="cyan"
            subtitle="Reachable contacts for follow-up"
          />

          <StatCard
            title="Customer Revenue"
            value={formatMoney(
              summary.total_customer_revenue,
              resolveCurrencyCode(summary.currency)
            )}
            tone="amber"
            subtitle="Revenue attributed to known customers"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.3fr,0.7fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Customer Directory
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Search by name, phone, address, email, or notes.
                </p>
              </div>

              <form
                onSubmit={handleSearchSubmit}
                className="flex w-full flex-col gap-3 sm:flex-row lg:max-w-2xl"
              >
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search customers..."
                  className="w-full flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                />

                <div className="flex gap-3">
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)] transition hover:-translate-y-0.5 hover:bg-[var(--color-secondary)]"
                  >
                    Search
                  </button>

                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                  >
                    Clear
                  </button>
                </div>
              </form>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <SegmentButton active={segment === ""} onClick={() => setSegment("")}>
                All
              </SegmentButton>
              <SegmentButton active={segment === "vip"} onClick={() => setSegment("vip")}>
                VIP
              </SegmentButton>
              <SegmentButton
                title={customersSummaryStatCopy.segmentRepeatTooltip}
                active={segment === "repeat"}
                onClick={() => setSegment("repeat")}
              >
                Repeat
              </SegmentButton>
              <SegmentButton active={segment === "with_phone"} onClick={() => setSegment("with_phone")}>
                With Phone
              </SegmentButton>
              <SegmentButton active={segment === "new"} onClick={() => setSegment("new")}>
                New
              </SegmentButton>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={exporting || !canExportCustomers}
                  title={
                    canExportCustomers
                      ? "Download customer CSV"
                      : "This feature requires a higher plan. Upgrade in Subscription or ask your platform admin to enable it on your plan."
                  }
                  className={`inline-flex items-center justify-center rounded-2xl px-4 py-3 text-sm font-extrabold text-white transition ${
                    exporting || !canExportCustomers
                      ? "cursor-not-allowed bg-slate-300 opacity-60"
                      : "bg-slate-900 hover:-translate-y-0.5 hover:opacity-90"
                  }`}
                >
                  {exporting ? "Exporting..." : "Export CSV"}
                </button>

                <button
                  type="button"
                  onClick={handleCopyWhatsAppList}
                  disabled={!canExportCustomers}
                  title={
                    canExportCustomers
                      ? "Copy phone numbers for bulk WhatsApp"
                      : "This feature requires a higher plan. Upgrade in Subscription or ask your platform admin to enable it on your plan."
                  }
                  className={`inline-flex items-center justify-center rounded-2xl px-4 py-3 text-sm font-extrabold text-white transition ${
                    canExportCustomers
                      ? "bg-[#25D366] hover:-translate-y-0.5 hover:opacity-90"
                      : "cursor-not-allowed bg-slate-300 opacity-60"
                  }`}
                >
                  Copy WhatsApp List
                </button>
              </div>
              {!canExportCustomers ? (
                <p className="text-xs text-slate-500">
                  Upgrade your plan to unlock export tools.{" "}
                  <Link
                    to="/dashboard/subscription"
                    className="font-bold text-[var(--color-primary)] underline-offset-2 hover:underline"
                  >
                    View plans
                  </Link>
                </p>
              ) : null}
            </div>

            <div className="mt-6 space-y-4">
              {filteredCustomers.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                  {search || segment
                    ? businessCopy.filterNoMatchHint
                    : businessCopy.emptyCustomerHint}
                </div>
              ) : (
                filteredCustomers.map((customer) => {
                  const whatsappLink = buildWhatsAppLink(
                    customer.phone,
                    customer.name
                  );

                  return (
                    <div
                      key={customer.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-3">
                            <h4 className="text-xl font-extrabold text-slate-900">
                              {customer.name || "Guest Customer"}
                            </h4>

                            {isRepeatCustomer(customer) ? (
                              <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-red-700">
                                Repeat
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-slate-500 sm:grid-cols-2">
                            <div>Phone: {customer.phone || "--"}</div>
                            <div>Email: {customer.email || "--"}</div>
                            <div className="sm:col-span-2">
                              Address: {customer.address || "--"}
                            </div>
                            <div>Last order: {formatDate(customer.last_order_at)}</div>
                            <div>Created: {formatDate(customer.created_at)}</div>
                          </div>

                          {Array.isArray(customer.tags) && customer.tags.length > 0 ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {customer.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-red-700"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>

                        <div className="grid grid-cols-2 gap-3 lg:min-w-[260px]">
                          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-center">
                            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                              Orders
                            </div>
                            <div className="mt-1 text-2xl font-extrabold text-slate-900">
                              {orderCount(customer)}
                            </div>
                          </div>

                          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-center">
                            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                              Spent
                            </div>
                            <div className="mt-1 text-2xl font-extrabold text-slate-900">
                              {formatMoney(
                                customer.total_spent,
                                resolveCurrencyCode(
                                  customer.currency,
                                  summary.currency
                                )
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openCustomerDetails(customer.id)}
                            className="inline-flex items-center justify-center rounded-2xl bg-slate-900 px-4 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:opacity-90"
                          >
                            View Customer
                          </button>

                          {whatsappLink ? (
                            <a
                              href={whatsappLink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center justify-center rounded-2xl bg-[#25D366] px-4 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:opacity-90"
                            >
                              WhatsApp
                            </a>
                          ) : (
                            <div className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-500">
                              No WhatsApp
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900">
              Top Customers
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {businessCopy.topCustomersLine}
            </p>

            <div className="mt-6 space-y-3">
              {bestCustomers.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                  No customer ranking data yet.
                </div>
              ) : (
                bestCustomers.map((customer, index) => (
                  <div
                    key={customer.id}
                    className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                          Rank #{index + 1}
                        </div>
                        <div className="mt-1 truncate text-base font-extrabold text-slate-900">
                          {customer.name || "Guest Customer"}
                        </div>
                        <div className="mt-1 text-sm text-slate-500">
                          {customer.phone || "--"}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-lg font-extrabold text-slate-900">
                          {formatMoney(
                            customer.total_spent,
                            resolveCurrencyCode(
                              customer.currency,
                              summary.currency
                            )
                          )}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-500">
                          {orderCount(customer)} order
                          {orderCount(customer) > 1 ? "s" : ""}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <CustomerDetailsModal
        open={Boolean(selectedCustomer) || detailsLoading}
        onClose={() => {
          setSelectedCustomer(null);
          setSelectedOrders([]);
        }}
        loading={detailsLoading}
        customer={selectedCustomer}
        orders={selectedOrders}
        onSave={handleSaveCustomer}
        saving={savingCustomer}
      />
    </>
  );
}

