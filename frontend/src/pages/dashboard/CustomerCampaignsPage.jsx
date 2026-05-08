import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import LockedFeaturePage from "../../components/LockedFeaturePage";
import OwnerPlanUpgradeCallout from "../../components/OwnerPlanUpgradeCallout";
import {
  exportCampaignCustomers,
  getCampaignCustomers,
} from "../../services/customerService";
import { getStoredRestaurant } from "../../utils/authStorage";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";
import {
  campaignsWorkspaceCopy,
  getOwnerDashboardCopy,
} from "../../utils/ownerDashboardCopy";
import { hasFeature, isPlanFeatureDeniedError } from "../../utils/planAccess";
import { matchesSegmentFilter } from "../../utils/customerSegmentRules";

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

function SegmentButton({ active, children, onClick, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-2xl px-4 py-2.5 text-sm font-extrabold transition ${
        active
          ? "bg-[var(--color-primary)] text-white shadow-[0_16px_35px_rgba(239,68,68,0.20)]"
          : "border border-slate-200 bg-white text-slate-700 hover:-translate-y-0.5"
      } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
    >
      {children}
    </button>
  );
}

function TemplateCard({ active, title, text, onClick }) {
  return (
    <button
      type="button"
      title="Use this template in the composer"
      onClick={onClick}
      className={`w-full rounded-2xl border p-4 text-left transition ${
        active
          ? "border-red-500 bg-red-50 shadow-[0_16px_35px_rgba(239,68,68,0.10)]"
          : "border-slate-200 bg-white hover:-translate-y-0.5"
      }`}
    >
      <div className="text-sm font-extrabold text-slate-900">{title}</div>
      <div className="mt-2 line-clamp-4 text-sm text-slate-500">{text}</div>
    </button>
  );
}

function formatMoney(value, currency) {
  return formatCurrency(Number(value || 0), currency);
}

export default function CustomerCampaignsPage() {
  const restaurant = getStoredRestaurant();
  const businessCopy = getOwnerDashboardCopy(restaurant);
  const canCampaigns = hasFeature(restaurant, "campaigns");
  const canExportCustomers = hasFeature(restaurant || {}, "customers_export");
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(canCampaigns);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [exportPlanBlocked, setExportPlanBlocked] = useState(false);
  const [exportPlanMessage, setExportPlanMessage] = useState("");
  const [currency, setCurrency] = useState(null);
  const [notice, setNotice] = useState("");

  const [segment, setSegment] = useState("with_phone");
  const [search, setSearch] = useState("");

  const templates = [
    {
      key: "welcome_back",
      title: "Welcome Back",
      text: "Hello {{name}}, we miss you at {{business}}. Here is a special offer for your next order. Order today and enjoy a better experience with us.",
    },
    {
      key: "vip_offer",
      title: "VIP Offer",
      text: "Hello {{name}}, as one of our top customers at {{business}}, we prepared a special VIP offer just for you. Message us today to claim it.",
    },
    {
      key: "weekend_promo",
      title: "Weekend Promo",
      text: "Hello {{name}}, weekend is here. {{business}} has a limited-time offer for you today. Place your order now before the promo ends.",
    },
    {
      key: "new_customer",
      title: "New Customer Offer",
      text: "Hello {{name}}, thank you for your first order from {{business}}. We would love to welcome you back with a special offer on your next order.",
    },
  ];

  const [selectedTemplate, setSelectedTemplate] = useState(templates[0].key);
  const [businessName, setBusinessName] = useState(() => {
    const r = getStoredRestaurant();
    return String(r?.name || "").trim() || getOwnerDashboardCopy(r).businessNameFallback;
  });
  const [customMessage, setCustomMessage] = useState(templates[0].text);

  async function loadCustomers({ silent = false } = {}) {
    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const data = await getCampaignCustomers({
        search: search?.trim() || undefined,
      });
      const customersData = Array.isArray(data?.customers) ? data.customers : [];

      setCustomers(customersData);
      setCurrency(
        resolveCurrencyCode(
          data?.summary?.currency,
          customersData?.[0]?.currency
        )
      );
    } catch (err) {
      console.error("Failed to load customers:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load customers."
      );
      setCustomers([]);
      setCurrency(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (!canCampaigns) {
      return;
    }
    loadCustomers();
  }, [canCampaigns]);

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

        return matchesSegmentFilter(segment, customer);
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
    const fallback = businessCopy.businessNameFallback;
    return String(template || "")
      .replaceAll("{{name}}", customer?.name || "customer")
      .replaceAll("{{business}}", businessName || fallback)
      .replaceAll("{{restaurant}}", businessName || fallback);
  }

  async function handleExport() {
    if (!canCampaigns || !canExportCustomers) {
      return;
    }
    try {
      setExporting(true);
      setExportPlanBlocked(false);
      setExportPlanMessage("");
      await exportCampaignCustomers(filteredCustomers);
    } catch (err) {
      console.error("Failed to export customers:", err);
      if (isPlanFeatureDeniedError(err)) {
        setExportPlanBlocked(true);
        setExportPlanMessage(
          String(err?.response?.data?.message || "").trim()
        );
      } else {
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to export customers."
        );
      }
    } finally {
      setExporting(false);
    }
  }

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(customMessage);
      setNotice("Campaign message copied.");
      setError("");
    } catch (err) {
      setError("Failed to copy campaign message.");
      setNotice("");
    }
  }

  async function handleCopyPhones() {
    if (!canExportCustomers) {
      return;
    }
    const phones = withPhones
      .map((customer) => normalizePhoneForWhatsApp(customer.phone))
      .filter(Boolean)
      .join(",");

    if (!phones) {
      setError("No valid phone numbers in this audience.");
      setNotice("");
      return;
    }

    try {
      await navigator.clipboard.writeText(phones);
      setNotice("Audience phone list copied.");
      setError("");
    } catch (err) {
      setError("Failed to copy audience phone list.");
      setNotice("");
    }
  }

  if (!canCampaigns) {
    return (
      <LockedFeaturePage
        title="Customer Campaigns is not available"
        featureName="Campaigns"
        description="Build audiences, use templates, and prepare WhatsApp outreach. Upgrade your plan to unlock the campaign studio, or contact support if you expect access already."
        adminNote="Your platform admin can also turn campaigns on for your business as part of your plan."
      />
    );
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
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 px-5 py-6 text-white sm:px-7 sm:py-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.28em] text-red-200/90">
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
              <p className="mt-1 text-lg font-black">
                {formatMoney(totalRevenue, currency)}
              </p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 px-4 py-5 xl:grid-cols-[0.9fr,1.1fr] lg:px-6 lg:py-6">
          <section className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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
                  title={campaignsWorkspaceCopy.refreshButtonTitle}
                  className="inline-flex min-h-[2.5rem] items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {refreshing ? "Refreshing…" : campaignsWorkspaceCopy.refreshButtonLabel}
                </button>
              </div>

              {error ? (
                <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}
              {notice ? (
                <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                  {notice}
                </div>
              ) : null}

              <div className="mt-5">
                <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                  Search audience
                </label>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  disabled={refreshing}
                  placeholder="Search by name, phone, email, notes…"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100 disabled:cursor-not-allowed disabled:opacity-70"
                />
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  {campaignsWorkspaceCopy.searchHelper}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <SegmentButton
                  active={segment === "with_phone"}
                  disabled={refreshing}
                  onClick={() => setSegment("with_phone")}
                >
                  With Phone
                </SegmentButton>
                <SegmentButton
                  active={segment === ""}
                  disabled={refreshing}
                  onClick={() => setSegment("")}
                >
                  All
                </SegmentButton>
                <SegmentButton
                  active={segment === "vip"}
                  disabled={refreshing}
                  onClick={() => setSegment("vip")}
                >
                  VIP
                </SegmentButton>
                <SegmentButton
                  active={segment === "repeat"}
                  disabled={refreshing}
                  onClick={() => setSegment("repeat")}
                >
                  Repeat
                </SegmentButton>
                <SegmentButton
                  active={segment === "new"}
                  disabled={refreshing}
                  onClick={() => setSegment("new")}
                >
                  New
                </SegmentButton>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                {campaignsWorkspaceCopy.segmentHelper}
              </p>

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
                    {formatMoney(totalRevenue, currency)}
                  </div>
                </div>
              </div>

              {exportPlanBlocked ? (
                <div className="mt-5">
                  <OwnerPlanUpgradeCallout message={exportPlanMessage} />
                </div>
              ) : null}

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={exporting || !canExportCustomers}
                  title={
                    canExportCustomers
                      ? campaignsWorkspaceCopy.exportCsvButtonTitle
                      : "Customer export is included on higher plans. Upgrade in Subscription or ask your platform admin to enable it."
                  }
                  className={`inline-flex min-h-[2.75rem] items-center justify-center rounded-2xl px-4 py-3 text-sm font-extrabold text-white transition ${
                    exporting || !canExportCustomers
                      ? "cursor-not-allowed bg-slate-300 opacity-60"
                      : "bg-slate-900 hover:-translate-y-0.5 hover:opacity-90"
                  }`}
                >
                  {exporting ? "Exporting…" : "Export CSV"}
                </button>

                <button
                  type="button"
                  onClick={handleCopyPhones}
                  disabled={!canExportCustomers || exporting}
                  title={
                    canExportCustomers
                      ? campaignsWorkspaceCopy.copyPhonesButtonTitle
                      : "Customer export is included on higher plans. Upgrade in Subscription or ask your platform admin to enable it."
                  }
                  className={`inline-flex min-h-[2.75rem] items-center justify-center rounded-2xl px-4 py-3 text-sm font-extrabold text-white transition ${
                    canExportCustomers && !exporting
                      ? "bg-[#25D366] hover:-translate-y-0.5 hover:opacity-90"
                      : "cursor-not-allowed bg-slate-300 opacity-60"
                  }`}
                >
                  Copy phone list
                </button>
              </div>
              {canExportCustomers ? (
                <p className="mt-3 text-xs leading-relaxed text-slate-500">
                  {campaignsWorkspaceCopy.exportToolsNote}
                </p>
              ) : null}
              {!canExportCustomers ? (
                <p className="mt-3 text-xs text-slate-500">
                  Export tools (CSV and bulk phone copy) need customer export on your plan.{" "}
                  <Link
                    to="/dashboard/subscription"
                    className="font-bold text-[var(--color-primary)] underline-offset-2 hover:underline"
                  >
                    View plans
                  </Link>
                </p>
              ) : null}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-black text-slate-900">
                Campaign Composer
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Write your message once, then use it across the selected audience.
              </p>

              <div className="mt-5">
                <label className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                  {businessCopy.nameFieldLabel}
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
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
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-100"
                />
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  title="Copy message text to clipboard"
                  className="inline-flex min-h-[2.75rem] items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                >
                  Copy message
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    Campaign Preview
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Preview how the message looks on real customers.
                  </p>
                </div>

                <div className="rounded-full border border-red-100 bg-red-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-red-700">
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
                        className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 shadow-sm"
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

