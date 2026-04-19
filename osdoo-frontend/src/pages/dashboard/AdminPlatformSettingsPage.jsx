import { useEffect, useState } from "react";
import AccordionSection from "../../components/AccordionSection";
import ImageUploadField from "../../components/ImageUploadField";
import {
  DEFAULT_SYSTEM_SETTINGS,
  getAdminSystemSettings,
  updateAdminSystemSettings,
} from "../../services/systemSettingsService";
import {
  DEFAULT_PLATFORM_BRANDING,
  getAdminPlatformSettings,
  updateAdminPlatformSettings,
} from "../../services/platformSettingsService";

const identityFields = [
  { key: "platform_name", label: "Platform Name", required: true },
  { key: "support_email", label: "Support Email", type: "email" },
  { key: "support_phone", label: "Support Phone" },
];

const homepageFields = [
  { key: "hero_title", label: "Hero Title" },
  { key: "hero_subtitle", label: "Hero Subtitle", multiline: true },
  { key: "hero_cta_text", label: "Primary CTA Text" },
  { key: "hero_cta_secondary", label: "Secondary CTA Text" },
  { key: "footer_text", label: "Footer Text" },
];

const socialFields = [
  { key: "facebook_url", label: "Facebook URL" },
  { key: "instagram_url", label: "Instagram URL" },
  { key: "whatsapp_url", label: "WhatsApp URL" },
  { key: "x_url", label: "X URL" },
  { key: "linkedin_url", label: "LinkedIn URL" },
];

const visibilityFields = [
  {
    key: "show_features_section",
    label: "Show features section",
    description: "Display the homepage feature cards.",
  },
  {
    key: "show_restaurants_section",
    label: "Show restaurants section",
    description: "Display the homepage restaurant-facing trust cards.",
  },
  {
    key: "show_pricing_section",
    label: "Show pricing section",
    description: "Display public plan cards on the homepage.",
  },
  {
    key: "show_social_links",
    label: "Show social links",
    description: "Display configured social links in public surfaces.",
  },
];

function FieldInput({ field, value, onChange }) {
  if (field.multiline) {
    return (
      <textarea
        value={value || ""}
        onChange={(e) => onChange(field.key, e.target.value)}
        rows={4}
        className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
      />
    );
  }

  return (
    <input
      type={field.type || "text"}
      value={value || ""}
      onChange={(e) => onChange(field.key, e.target.value)}
      required={field.required}
      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
    />
  );
}

function SettingsSection({ title, description, children }) {
  return (
    <AccordionSection title={title} description={description} defaultOpen>
      {children}
    </AccordionSection>
  );
}

function normalizePreviewUrl(value) {
  return String(value || "").trim();
}

function socialSummary(form) {
  return socialFields
    .filter((field) => normalizePreviewUrl(form[field.key]))
    .map((field) => field.label.replace(" URL", ""));
}

export default function AdminPlatformSettingsPage() {
  const [form, setForm] = useState(DEFAULT_PLATFORM_BRANDING);
  const [systemForm, setSystemForm] = useState(DEFAULT_SYSTEM_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        setLoading(true);
        setError("");
        const [settings, systemSettings] = await Promise.all([
          getAdminPlatformSettings(),
          getAdminSystemSettings(),
        ]);
        setForm(settings);
        setSystemForm(systemSettings);
      } catch (err) {
        console.error("Failed to load platform settings:", err);
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load platform settings."
        );
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  function updateField(key, value) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
    setMessage("");
    setError("");
  }

  function updateBooleanField(key, checked) {
    updateField(key, checked);
  }

  function updateSystemField(key, value) {
    setSystemForm((prev) => ({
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

      const [settings, systemSettings] = await Promise.all([
        updateAdminPlatformSettings({
          ...form,
          platform_name:
            String(form.platform_name || "").trim() ||
            DEFAULT_PLATFORM_BRANDING.platform_name,
          homepage_variant: ["A", "B", "C"].includes(form.homepage_variant)
            ? form.homepage_variant
            : DEFAULT_PLATFORM_BRANDING.homepage_variant,
        }),
        updateAdminSystemSettings({
          ...systemForm,
          app_name:
            String(systemForm.app_name || "").trim() ||
            DEFAULT_SYSTEM_SETTINGS.app_name,
          currency:
            String(systemForm.currency || "").trim() ||
            DEFAULT_SYSTEM_SETTINGS.currency,
          timezone:
            String(systemForm.timezone || "").trim() ||
            DEFAULT_SYSTEM_SETTINGS.timezone,
        }),
      ]);

      setForm(settings);
      setSystemForm(systemSettings);
      setMessage("Platform settings saved successfully.");
    } catch (err) {
      console.error("Failed to save platform settings:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to save platform settings."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">
          Platform Customization
        </h2>
        <p className="mt-3 text-sm text-slate-500">
          Loading platform settings...
        </p>
      </div>
    );
  }

  const configuredSocialLinks = socialSummary(form);
  const previewLogo = normalizePreviewUrl(form.platform_logo);
  const previewFavicon = normalizePreviewUrl(form.platform_favicon);
  const previewName =
    String(form.platform_name || "").trim() ||
    DEFAULT_PLATFORM_BRANDING.platform_name;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          Platform Customization
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Manage the global white-label identity, homepage content, theme
          accents, and public visibility controls.
        </p>
      </div>

      <div className="overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
        <div
          className="px-6 py-7 text-white sm:px-8"
          style={{
            background: `linear-gradient(135deg, ${
              form.primary_color || DEFAULT_PLATFORM_BRANDING.primary_color
            }, ${
              form.secondary_color || DEFAULT_PLATFORM_BRANDING.secondary_color
            })`,
          }}
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/30 bg-white/95 shadow-lg">
                {previewLogo ? (
                  <img
                    src={previewLogo}
                    alt={`${previewName} logo preview`}
                    className="h-full w-full object-contain p-2"
                  />
                ) : (
                  <span className="text-2xl font-black text-slate-900">
                    {previewName.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-[0.22em] text-white/75">
                  Admin Brand Preview
                </p>
                <h3 className="mt-1 truncate text-3xl font-black">
                  {previewName}
                </h3>
                <p className="mt-1 text-sm font-semibold text-white/80">
                  {form.support_email || "No support email configured"}
                  {form.support_phone ? ` · ${form.support_phone}` : ""}
                </p>
              </div>
            </div>

            <div className="grid gap-2 text-sm sm:min-w-[220px]">
              <div className="rounded-2xl border border-white/20 bg-white/15 px-4 py-3 backdrop-blur">
                <span className="font-black">Favicon:</span>{" "}
                {previewFavicon ? "Configured" : "Not configured"}
              </div>
              <div className="rounded-2xl border border-white/20 bg-white/15 px-4 py-3 backdrop-blur">
                <span className="font-black">Social:</span>{" "}
                {configuredSocialLinks.length
                  ? configuredSocialLinks.join(", ")
                  : "No links configured"}
              </div>
            </div>
          </div>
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

      <form onSubmit={handleSubmit} className="space-y-6">
        <SettingsSection
          title="Branding"
          description="Core platform identity used across public and admin-facing surfaces."
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {identityFields.map((field) => (
              <div key={field.key}>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  {field.label}
                </label>
                <FieldInput
                  field={field}
                  value={form[field.key]}
                  onChange={updateField}
                />
              </div>
            ))}

            <div className="md:col-span-2">
              <ImageUploadField
                label="Platform Logo"
                value={form.platform_logo}
                folder="platform"
                onChange={(url) => updateField("platform_logo", url)}
                helper="Used as the public and dashboard platform logo."
              />
            </div>

            <div className="md:col-span-2">
              <ImageUploadField
                label="Platform Favicon"
                value={form.platform_favicon}
                folder="platform"
                onChange={(url) => updateField("platform_favicon", url)}
                helper="Store the favicon image URL for brand-aware surfaces."
              />
            </div>
          </div>
        </SettingsSection>

        <SettingsSection
          title="Appearance"
          description="Simple no-code controls for the public homepage layout, hero content, and footer text."
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Homepage Variant
              </label>
              <select
                value={form.homepage_variant || "A"}
                onChange={(e) => updateField("homepage_variant", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
              >
                <option value="A">Variant A - Classic</option>
                <option value="B">Variant B - Preview First</option>
                <option value="C">Variant C - Centered</option>
              </select>
            </div>

            {homepageFields.map((field) => (
              <div
                key={field.key}
                className={field.multiline ? "md:col-span-2" : ""}
              >
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  {field.label}
                </label>
                <FieldInput
                  field={field}
                  value={form[field.key]}
                  onChange={updateField}
                />
              </div>
            ))}
          </div>
        </SettingsSection>

        <SettingsSection
          title="Theme Colors"
          description="Accent colors applied with safe inline styles without changing the Tailwind build."
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Primary Color
              </label>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={form.primary_color || DEFAULT_PLATFORM_BRANDING.primary_color}
                  onChange={(e) => updateField("primary_color", e.target.value)}
                  className="h-12 w-14 rounded-2xl border border-slate-200 bg-white p-1"
                />
                <input
                  type="text"
                  value={form.primary_color || ""}
                  onChange={(e) => updateField("primary_color", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Secondary Color
              </label>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={
                    form.secondary_color ||
                    DEFAULT_PLATFORM_BRANDING.secondary_color
                  }
                  onChange={(e) => updateField("secondary_color", e.target.value)}
                  className="h-12 w-14 rounded-2xl border border-slate-200 bg-white p-1"
                />
                <input
                  type="text"
                  value={form.secondary_color || ""}
                  onChange={(e) => updateField("secondary_color", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
                />
              </div>
            </div>
          </div>
        </SettingsSection>

        <SettingsSection
          title="Visibility Controls"
          description="Toggle major public homepage sections and social links without changing code."
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibilityFields.map((field) => (
              <label
                key={field.key}
                className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <input
                  type="checkbox"
                  checked={form[field.key] !== false}
                  onChange={(e) =>
                    updateBooleanField(field.key, e.target.checked)
                  }
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <span>
                  <span className="block text-sm font-black text-slate-900">
                    {field.label}
                  </span>
                  <span className="mt-1 block text-sm leading-5 text-slate-500">
                    {field.description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </SettingsSection>

        <SettingsSection
          title="Notifications"
          description="Safe platform-level operational settings that should never edit environment files."
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                App Name
              </label>
              <input
                type="text"
                value={systemForm.app_name || ""}
                onChange={(e) => updateSystemField("app_name", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                System Support Email
              </label>
              <input
                type="email"
                value={systemForm.support_email || ""}
                onChange={(e) =>
                  updateSystemField("support_email", e.target.value)
                }
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Currency
              </label>
              <input
                type="text"
                value={systemForm.currency || ""}
                onChange={(e) => updateSystemField("currency", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Timezone
              </label>
              <input
                type="text"
                value={systemForm.timezone || ""}
                onChange={(e) => updateSystemField("timezone", e.target.value)}
                placeholder="UTC"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
              />
            </div>
          </div>
        </SettingsSection>

        <SettingsSection
          title="Social Links"
          description="Links are rendered publicly only when social links are enabled and URLs are configured."
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {socialFields.map((field) => (
              <div key={field.key}>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  {field.label}
                </label>
                <FieldInput
                  field={field}
                  value={form[field.key]}
                  onChange={updateField}
                />
              </div>
            ))}
          </div>
        </SettingsSection>

        <div className="flex flex-col gap-4 rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Settings are used by the existing public homepage and brand-aware
            surfaces with safe defaults when values are blank.
          </div>

          <button
            type="submit"
            disabled={saving}
            className={`inline-flex items-center justify-center rounded-2xl px-5 py-3 text-sm font-extrabold text-white transition ${
              saving
                ? "cursor-not-allowed bg-slate-300"
                : "bg-[#14B8A6] shadow-[0_16px_35px_rgba(20,184,166,0.20)] hover:-translate-y-0.5 hover:bg-[#0f9f90]"
            }`}
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
