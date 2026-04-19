import { useEffect, useMemo, useState } from "react";
import {
  exportCustomers,
  getCustomers,
} from "../../services/customerService";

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

function buildWhatsAppLink(phone, message) {
  const normalized = normalizePhoneForWhatsApp(phone);
  if (!normalized) return null;

  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

function SegmentButton({ active, children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl px-4 py-2.5 text-sm font-extrabold transition ${
        active
          ? "bg-[#14B8A6] text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)]"
          : "border border-slate-200 bg-white text-slate-700 hover:-translate-y-0.5"
      }`}
    >
      {children}
    </button>
  );
}

function TemplateCard({ active, title, text, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-[24px] border p-4 text-left transition ${
        active
          ? "border-teal-500 bg-teal-50 shadow-[0_16px_35px_rgba(20,184,166,0.10)]"
          : "border-slate-200 bg-white hover:-translate-y-0.5"
      }`}
    >
      <div className="text-sm font-extrabold text-slate-900">{title}</div>
      <div className="mt-2 line-clamp-4 text-sm text-slate-500">{text}</div>
    </button>
  );
}

function formatMoney(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

export default function CustomerCampaignsPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  const [segment, setSegment] = useState("with_phone");
  const [search, setSearch] = useState("");

  const templates = [
    {
      key: "welcome_back",
      title: "Welcome Back",
      text: "Hello {{name}}, we miss you at {{restaurant}}. Here is a special offer for your next order. Order today and enjoy a better experience with us.",
    },
    {
      key: "vip_offer",
      title: "VIP Offer",
      text: "Hello {{name}}, as one of our top customers at {{restaurant}}, we prepared a special VIP offer just for you. Message us today to claim it.",
    },
    {
      key: "weekend_promo",
      title: "Weekend Promo",
      text: "Hello {{name}}, weekend is here. {{restaurant}} has a limited-time offer for you today. Place your order now before the promo ends.",
    },
    {
      key: "new_customer",
      title: "New Customer Offer",
      text: "Hello {{name}}, thank you for your first order from {{restaurant}}. We would love to welcome you back with a special offer on your next order.",
    },
  ];

  const [selectedTemplate, setSelectedTemplate] = useState(templates[0].key);
  const [restaurantName, setRestaurantName] = useState("Restaurant");
  const [customMessage, setCustomMessage] = useState(templates[0].text);

  async function loadCustomers({ silent = false } = {}) {
    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const data = await getCustomers(search);
      const customersData = Array.isArray(data?.customers) ? data.customers : [];

      setCustomers(customersData);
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

  useEffect(() => {
    const template = templates.find((item) => item.key === selectedTemplate);
    if (template) {
      setCustomMessage(template.text);
    }
  }, [selectedTemplate]);

  const filteredCustomers = useMemo(() => {
    return customers
      .filter((customer) => {
        if (search.trim()) {
          const haystack = [
            customer.name,
            customer.phone,
            customer.email,
            customer.address,
            customer.notes,
          ]
            .join(" ")
            .toLowerCase();

          if (!haystack.includes(search.trim().toLowerCase())) {
            return false;
          }
        }

        if (segment === "vip") return Number(customer.total_spent || 0) > 50;
        if (segment === "repeat") return Number(customer.orders_count || 0) > 1;
        if (segment === "with_phone") return Boolean(customer.phone);
        if (segment === "new") return Number(customer.orders_count || 0) <= 1;

        return true;
      })
      .sort((a, b) => Number(b.total_spent || 0) - Number(a.total_spent || 0));
  }, [customers, segment, search]);

  const withPhones = useMemo(() => {
    return filteredCustomers.filter((customer) => normalizePhoneForWhatsApp(customer.phone));
  }, [filteredCustomers]);

  const totalRevenue = useMemo(() => {
    return filteredCustomers.reduce(
      (sum, customer) => sum + Number(customer.total_spent || 0),
      0
    );
  }, [filteredCustomers]);

  function personalizeMessage(template, customer) {
    return String(template || "")
      .replaceAll("{{name}}", customer?.name || "customer")
      .replaceAll("{{restaurant}}", restaurantName || "our restaurant");
  }

  async function handleExport() {
    try {
      setExporting(true);
      await exportCustomers({ segment, search });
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

  async function handleCopyMessage() {
    await navigator.clipboard.writeText(customMessage);
    alert("Campaign message copied.");
  }

  async function handleCopyPhones() {
    const phones = withPhones
      .map((customer) => normalizePhoneForWhatsApp(customer.phone))
      .filter(Boolean)
      .join(",");

    if (!phones) {
      alert("No valid phone numbers in this audience.");
      return;
    }

    await navigator.clipboard.writeText(phones);
    alert("Audience phone list copied.");
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">Customer Campaigns</h2>
        <p className="mt-3 text-sm text-slate-500">Loading campaign workspace...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <div className="bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.18),_transparent_45%),linear-gradient(135deg,#0F172A,#111827)] px-5 py-6 text-white sm:px-7 sm:py-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.28em] text-teal-200/90">
                Campaign Studio
              </p>
              <h1 className="mt-2 text-2xl font-black sm:text-3xl">
                Customer Campaigns
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-200">
                Build targeted customer audiences, choose campaign templates,
                preview messages, and prepare WhatsApp-ready outreach.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-200">
                  Audience
                </p>
                <p className="mt-1 text-lg font-black">{filteredCustomers.length}</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-200">
                  Revenue
                </p>
                <p className="mt-1 text-lg font-black">{formatMoney(totalRevenue)}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 px-4 py-5 xl:grid-cols-[0.9fr,1.1fr] lg:px-6 lg:py-6">
          <section className="space-y-5">
            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Audience Builder
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Segment customers before preparing your campaign.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => loadCustomers({ silent: true })}
                  disabled={refreshing}
                  className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                >
                  {refreshing ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {error ? (
                <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <div className="mt-5">
                <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                  Search Audience
                </label>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, phone, email, notes..."
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
                />
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <SegmentButton active={segment === "with_phone"} onClick={() => setSegment("with_phone")}>
                  With Phone
                </SegmentButton>
                <SegmentButton active={segment === ""} onClick={() => setSegment("")}>
                  All
                </SegmentButton>
                <SegmentButton active={segment === "vip"} onClick={() => setSegment("vip")}>
                  VIP
                </SegmentButton>
                <SegmentButton active={segment === "repeat"} onClick={() => setSegment("repeat")}>
                  Repeat
                </SegmentButton>
                <SegmentButton active={segment === "new"} onClick={() => setSegment("new")}>
                  New
                </SegmentButton>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Selected
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">
                    {filteredCustomers.length}
                  </div>
                </div>

                <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Reachable
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">
                    {withPhones.length}
                  </div>
                </div>

                <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Revenue
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">
                    {formatMoney(totalRevenue)}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={exporting}
                  className={`inline-flex items-center justify-center rounded-2xl px-4 py-3 text-sm font-extrabold text-white transition ${
                    exporting
                      ? "cursor-not-allowed bg-slate-300"
                      : "bg-slate-900 hover:-translate-y-0.5 hover:opacity-90"
                  }`}
                >
                  {exporting ? "Exporting..." : "Export CSV"}
                </button>

                <button
                  type="button"
                  onClick={handleCopyPhones}
                  className="inline-flex items-center justify-center rounded-2xl bg-[#25D366] px-4 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:opacity-90"
                >
                  Copy Phone List
                </button>
              </div>
            </div>

            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
              <h2 className="text-lg font-black text-slate-900">
                Templates
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Pick a base template, then customize it.
              </p>

              <div className="mt-5 space-y-3">
                {templates.map((template) => (
                  <TemplateCard
                    key={template.key}
                    active={selectedTemplate === template.key}
                    title={template.title}
                    text={template.text}
                    onClick={() => setSelectedTemplate(template.key)}
                  />
                ))}
              </div>
            </div>
          </section>

          <section className="space-y-5">
            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
              <h2 className="text-lg font-black text-slate-900">
                Campaign Composer
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Write your message once, then use it across the selected audience.
              </p>

              <div className="mt-5">
                <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                  Restaurant Name
                </label>
                <input
                  type="text"
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
                />
              </div>

              <div className="mt-5">
                <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                  Campaign Message
                </label>
                <textarea
                  rows={8}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
                />
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                >
                  Copy Message
                </button>
              </div>
            </div>

            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Campaign Preview
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Preview how the message looks on real customers.
                  </p>
                </div>

                <div className="rounded-full border border-teal-100 bg-teal-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-teal-700">
                  {withPhones.length} reachable
                </div>
              </div>

              {withPhones.length === 0 ? (
                <div className="mt-5 rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                  No reachable customers in this audience.
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {withPhones.slice(0, 8).map((customer) => {
                    const message = personalizeMessage(customMessage, customer);
                    const whatsappLink = buildWhatsAppLink(customer.phone, message);

                    return (
                      <div
                        key={customer.id}
                        className="rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4 shadow-sm"
                      >
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-black text-slate-900">
                                {customer.name || "Customer"}
                              </h3>

                              <span className="rounded-full bg-white px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-slate-700 shadow-sm">
                                {customer.phone || "--"}
                              </span>
                            </div>

                            <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">
                              {message}
                            </p>
                          </div>

                          <div className="flex flex-col gap-2 lg:min-w-[140px]">
                            {whatsappLink ? (
                              <a
                                href={whatsappLink}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center justify-center rounded-2xl bg-[#25D366] px-4 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:opacity-90"
                              >
                                Send via WA
                              </a>
                            ) : null}

                            <button
                              type="button"
                              onClick={() =>
                                navigator.clipboard.writeText(message)
                              }
                              className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                            >
                              Copy
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
