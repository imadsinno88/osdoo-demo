import { useEffect, useState } from "react";
import api from "../../services/api";
import AccordionSection from "../../components/AccordionSection";
import ImageUploadField from "../../components/ImageUploadField";
import { getSettings, updateSettings } from "../../services/settingsService";
import {
  getPaymentMethods,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
} from "../../services/paymentMethodService";
import { MENU_TEMPLATES } from "../../constants/menuTemplates";

function SectionCard({ title, description, children }) {
  return (
    <AccordionSection title={title} description={description} defaultOpen>
      {children}
    </AccordionSection>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-bold text-slate-800">
        {label}
      </label>
      {children}
    </div>
  );
}

function Toggle({ label, checked, onChange, hint = "" }) {
  return (
    <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="mt-1"
      />
      <span>
        <span className="block text-sm font-bold text-slate-900">{label}</span>
        {hint ? (
          <span className="mt-1 block text-xs text-slate-500">{hint}</span>
        ) : null}
      </span>
    </label>
  );
}

function PaymentMethodTypeLabel({ type }) {
  const labels = {
    cod: "Cash on Delivery",
    whish_money: "Whish Money",
    card: "Card / Gateway",
    manual: "Manual / Traditional",
  };

  return (
    <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
      {labels[type] || type}
    </span>
  );
}

function formatDateTime(value) {
  if (!value) return "--";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "--";
  }

  return date.toLocaleString();
}

const emptyPaymentForm = {
  name: "",
  type: "manual",
  is_active: true,
  phone: "",
  account_name: "",
  account_number: "",
  instructions: "",
  payment_link: "",
  sort_order: 0,
};

function getErrorMessage(err, fallback) {
  const errors = err?.response?.data?.errors;

  if (errors && typeof errors === "object") {
    const first = Object.values(errors).flat().filter(Boolean)[0];
    if (first) return String(first);
  }

  return err?.response?.data?.message || err?.message || fallback;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    name: "",
    email: "",
    phone: "",
    whatsapp: "",
    address: "",

    brand_name: "",
    description: "",
    primary_color: "#0ea5e9",
    secondary_color: "#0f172a",
    logo_url: "",
    cover_image: "",
    menu_template: "modern",
    menu_primary_color: "#14B8A6",
    menu_accent_color: "#F97316",
    menu_style: "light",
    instagram: "",
    facebook: "",
    tiktok: "",
    website: "",
    google_maps_link: "",

    accepts_orders: true,
    enable_table_order: true,
    enable_pickup: true,
    enable_delivery: true,

    opening_time: "08:00",
    closing_time: "23:00",
    use_schedule: true,

    min_order: 0,
    delivery_fee: 0,
    delivery_time: 30,

    cash: true,
    whish_money: true,
    monty_pay: false,
    card_ready: false,
  });

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [paymentForm, setPaymentForm] = useState(emptyPaymentForm);
  const [editingPaymentId, setEditingPaymentId] = useState(null);

  const [stories, setStories] = useState([]);
  const [storyImage, setStoryImage] = useState(null);
  const [storyCaption, setStoryCaption] = useState("");
  const [storiesLoading, setStoriesLoading] = useState(true);
  const [storySaving, setStorySaving] = useState(false);
  const [storyDeletingId, setStoryDeletingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [paymentSuccess, setPaymentSuccess] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [storySuccess, setStorySuccess] = useState("");
  const [storyError, setStoryError] = useState("");

  useEffect(() => {
    load();
  }, []);

  async function load() {
    try {
      setLoading(true);
      setError("");
      setPaymentError("");

      const [settingsData, methodsData] = await Promise.all([
        getSettings(),
        getPaymentMethods(),
      ]);

      setSettings({
        name: settingsData.name || "",
        email: settingsData.email || "",
        phone: settingsData.phone || "",
        whatsapp: settingsData.whatsapp || "",
        address: settingsData.address || "",

        brand_name: settingsData.brand_name || "",
        description: settingsData.description || "",
        primary_color: settingsData.primary_color || "#0ea5e9",
        secondary_color: settingsData.secondary_color || "#0f172a",
        logo_url: settingsData.logo_url || "",
        cover_image: settingsData.cover_image || "",
        menu_template: settingsData.menu_template || "modern",
        menu_primary_color: settingsData.menu_primary_color || "#14B8A6",
        menu_accent_color: settingsData.menu_accent_color || "#F97316",
        menu_style: settingsData.menu_style || "light",
        instagram: settingsData.instagram || "",
        facebook: settingsData.facebook || "",
        tiktok: settingsData.tiktok || "",
        website: settingsData.website || "",
        google_maps_link: settingsData.google_maps_link || "",

        accepts_orders: Boolean(settingsData.accepts_orders),
        enable_table_order: Boolean(settingsData.enable_table_order),
        enable_pickup: Boolean(settingsData.enable_pickup),
        enable_delivery: Boolean(settingsData.enable_delivery),

        opening_time: settingsData.opening_time || "08:00",
        closing_time: settingsData.closing_time || "23:00",
        use_schedule: Boolean(settingsData.use_schedule),

        min_order: Number(settingsData.min_order ?? 0),
        delivery_fee: Number(settingsData.delivery_fee ?? 0),
        delivery_time: Number(settingsData.delivery_time ?? 30),

        cash: Boolean(settingsData.cash),
        whish_money: Boolean(settingsData.whish_money),
        monty_pay: false,
        card_ready: Boolean(settingsData.card_ready),
      });

      setPaymentMethods(Array.isArray(methodsData) ? methodsData : []);
      await loadStories();
    } catch (err) {
      console.error(err);
      setError("Failed to load settings");
      setPaymentError("Failed to load payment methods");
      setStoryError("Failed to load stories");
    } finally {
      setLoading(false);
    }
  }

  async function loadStories() {
    try {
      setStoriesLoading(true);
      const response = await api.get("/stories");
      setStories(Array.isArray(response?.data?.stories) ? response.data.stories : []);
    } catch (err) {
      console.error("Failed to load stories:", err);
      setStories([]);
      setStoryError("Failed to load stories.");
    } finally {
      setStoriesLoading(false);
    }
  }

  function updateField(key, value) {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function updatePaymentForm(key, value) {
    setPaymentForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function resetPaymentForm() {
    setPaymentForm(emptyPaymentForm);
    setEditingPaymentId(null);
    setPaymentSuccess("");
    setPaymentError("");
  }

  function startEditPayment(method) {
    setEditingPaymentId(method.id);
    setPaymentForm({
      name: method.name || "",
      type: method.type || "manual",
      is_active: Boolean(method.is_active),
      phone: method.phone || "",
      account_name: method.account_name || "",
      account_number: method.account_number || "",
      instructions: method.instructions || "",
      payment_link: method.payment_link || "",
      sort_order: Number(method.sort_order ?? 0),
    });
    setPaymentSuccess("");
    setPaymentError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setSaving(true);
      setSuccess("");
      setError("");

      const payload = {
        ...settings,
        menu_template: settings.menu_template || "modern",
        monty_pay: false,
      };

      await updateSettings(payload);

      setSuccess("Saved successfully");
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Failed to save settings."));
    } finally {
      setSaving(false);
    }
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();

    try {
      setPaymentSaving(true);
      setPaymentSuccess("");
      setPaymentError("");

      if (editingPaymentId) {
        await updatePaymentMethod(editingPaymentId, paymentForm);
        setPaymentSuccess("Payment method updated successfully.");
      } else {
        await createPaymentMethod(paymentForm);
        setPaymentSuccess("Payment method created successfully.");
      }

      const methodsData = await getPaymentMethods();
      setPaymentMethods(Array.isArray(methodsData) ? methodsData : []);
      resetPaymentForm();
    } catch (err) {
      console.error(err);
      setPaymentError("Failed to save payment method.");
    } finally {
      setPaymentSaving(false);
    }
  }

  async function handleDeletePayment(id) {
    const confirmed = window.confirm("Delete this payment method?");
    if (!confirmed) return;

    try {
      setPaymentError("");
      setPaymentSuccess("");

      await deletePaymentMethod(id);

      const methodsData = await getPaymentMethods();
      setPaymentMethods(Array.isArray(methodsData) ? methodsData : []);

      if (editingPaymentId === id) {
        resetPaymentForm();
      }

      setPaymentSuccess("Payment method deleted successfully.");
    } catch (err) {
      console.error(err);
      setPaymentError("Failed to delete payment method.");
    }
  }

  async function handleToggleActive(method) {
    try {
      setPaymentError("");
      setPaymentSuccess("");

      await updatePaymentMethod(method.id, {
        ...method,
        is_active: !method.is_active,
      });

      const methodsData = await getPaymentMethods();
      setPaymentMethods(Array.isArray(methodsData) ? methodsData : []);
    } catch (err) {
      console.error(err);
      setPaymentError("Failed to update payment method status.");
    }
  }

  async function handleStorySubmit(e) {
    e.preventDefault();

    try {
      setStorySaving(true);
      setStorySuccess("");
      setStoryError("");

      if (!storyImage) {
        setStoryError("Please choose a story image.");
        return;
      }

      const formData = new FormData();
      formData.append("image", storyImage);

      if (storyCaption.trim()) {
        formData.append("caption", storyCaption.trim());
      }

      await api.post("/stories", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setStoryImage(null);
      setStoryCaption("");
      const fileInput = document.getElementById("story-image-input");
      if (fileInput) {
        fileInput.value = "";
      }

      setStorySuccess("Story uploaded successfully.");
      await loadStories();
    } catch (err) {
      console.error("Failed to upload story:", err);
      setStoryError(
        err?.response?.data?.message || "Failed to upload story."
      );
    } finally {
      setStorySaving(false);
    }
  }

  async function handleDeleteStory(id) {
    const confirmed = window.confirm("Delete this story?");
    if (!confirmed) return;

    try {
      setStoryDeletingId(id);
      setStorySuccess("");
      setStoryError("");

      await api.delete(`/stories/${id}`);
      setStorySuccess("Story deleted successfully.");
      await loadStories();
    } catch (err) {
      console.error("Failed to delete story:", err);
      setStoryError(
        err?.response?.data?.message || "Failed to delete story."
      );
    } finally {
      setStoryDeletingId(null);
    }
  }

  if (loading) return <div>Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-600">
          Restaurant Config
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          Settings
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Manage your restaurant operations, schedule, delivery rules, brand,
          and payment methods.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <SectionCard
          title="Branding"
          description="Main contact and identity details shown across your system."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Restaurant Name">
              <input
                value={settings.name}
                onChange={(e) => updateField("name", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>

            <Field label="Email">
              <input
                value={settings.email}
                onChange={(e) => updateField("email", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>

            <Field label="Phone">
              <input
                value={settings.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>

            <Field label="WhatsApp">
              <input
                value={settings.whatsapp}
                onChange={(e) => updateField("whatsapp", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>

            <div className="md:col-span-2">
              <Field label="Address">
                <input
                  value={settings.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                />
              </Field>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Appearance"
          description="Brand data and visual identity used by your restaurant."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Brand Name">
              <input
                value={settings.brand_name}
                onChange={(e) => updateField("brand_name", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>

            <div className="md:col-span-2">
              <ImageUploadField
                label="Restaurant Logo"
                value={settings.logo_url}
                folder="restaurants/logos"
                onChange={(url) => updateField("logo_url", url)}
                helper="Used as your restaurant logo where available."
              />
            </div>

            <div className="md:col-span-2">
              <ImageUploadField
                label="Restaurant Cover Image"
                value={settings.cover_image}
                folder="restaurants/covers"
                onChange={(url) => updateField("cover_image", url)}
                helper="Shown as the public menu hero cover image."
              />
            </div>

            <Field label="Primary Color">
              <input
                value={settings.primary_color}
                onChange={(e) => updateField("primary_color", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>

            <Field label="Secondary Color">
              <input
                value={settings.secondary_color}
                onChange={(e) => updateField("secondary_color", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>

            <div className="md:col-span-2">
              <Field label="Description">
                <textarea
                  value={settings.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  rows={4}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                />
              </Field>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Menu Design"
          description="Customize the public menu style without changing cart or order behavior."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field label="Menu Template">
              <select
                value={settings.menu_template}
                onChange={(e) => updateField("menu_template", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                {MENU_TEMPLATES.map((template) => (
                  <option key={template.value} value={template.value}>
                    {template.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Menu Primary Color">
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.menu_primary_color || "#14B8A6"}
                  onChange={(e) =>
                    updateField("menu_primary_color", e.target.value)
                  }
                  className="h-12 w-14 rounded-2xl border border-slate-200 bg-white p-1"
                />
                <input
                  value={settings.menu_primary_color}
                  onChange={(e) =>
                    updateField("menu_primary_color", e.target.value)
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                />
              </div>
            </Field>

            <Field label="Menu Accent Color">
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.menu_accent_color || "#F97316"}
                  onChange={(e) =>
                    updateField("menu_accent_color", e.target.value)
                  }
                  className="h-12 w-14 rounded-2xl border border-slate-200 bg-white p-1"
                />
                <input
                  value={settings.menu_accent_color}
                  onChange={(e) =>
                    updateField("menu_accent_color", e.target.value)
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                />
              </div>
            </Field>

            <Field label="Menu Style">
              <select
                value={settings.menu_style}
                onChange={(e) => updateField("menu_style", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </Field>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Instagram">
              <input
                value={settings.instagram}
                onChange={(e) => updateField("instagram", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                placeholder="https://instagram.com/restaurant"
              />
            </Field>

            <Field label="Facebook">
              <input
                value={settings.facebook}
                onChange={(e) => updateField("facebook", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                placeholder="https://facebook.com/restaurant"
              />
            </Field>

            <Field label="TikTok">
              <input
                value={settings.tiktok}
                onChange={(e) => updateField("tiktok", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                placeholder="https://tiktok.com/@restaurant"
              />
            </Field>

            <Field label="Website">
              <input
                value={settings.website}
                onChange={(e) => updateField("website", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                placeholder="https://restaurant.com"
              />
            </Field>

            <div className="md:col-span-2">
              <Field label="Google Maps Link">
                <input
                  value={settings.google_maps_link}
                  onChange={(e) =>
                    updateField("google_maps_link", e.target.value)
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                  placeholder="https://maps.google.com/..."
                />
              </Field>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Order Control"
          description="Control how customers can place orders on your restaurant."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Toggle
              label="Accept Orders"
              hint="Completely enable or disable incoming orders."
              checked={settings.accepts_orders}
              onChange={(e) => updateField("accepts_orders", e.target.checked)}
            />

            <Toggle
              label="Enable Delivery"
              hint="Allow customers to place delivery orders."
              checked={settings.enable_delivery}
              onChange={(e) => updateField("enable_delivery", e.target.checked)}
            />

            <Toggle
              label="Enable Pickup"
              hint="Allow customers to place pickup orders."
              checked={settings.enable_pickup}
              onChange={(e) => updateField("enable_pickup", e.target.checked)}
            />

            <Toggle
              label="Enable Table Order"
              hint="Allow QR/table ordering for dine-in."
              checked={settings.enable_table_order}
              onChange={(e) => updateField("enable_table_order", e.target.checked)}
            />
          </div>
        </SectionCard>

        <SectionCard
          title="Schedule"
          description="Control open/close hours and whether the restaurant uses a schedule."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-3">
              <Toggle
                label="Use Schedule"
                hint="Use opening and closing times to control availability."
                checked={settings.use_schedule}
                onChange={(e) => updateField("use_schedule", e.target.checked)}
              />
            </div>

            <Field label="Opening Time">
              <input
                type="time"
                value={settings.opening_time}
                onChange={(e) => updateField("opening_time", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>

            <Field label="Closing Time">
              <input
                type="time"
                value={settings.closing_time}
                onChange={(e) => updateField("closing_time", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>
          </div>
        </SectionCard>

        <SectionCard
          title="Delivery"
          description="Business rules used for delivery and ordering."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field label="Minimum Order">
              <input
                type="number"
                value={settings.min_order}
                onChange={(e) => updateField("min_order", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>

            <Field label="Delivery Fee">
              <input
                type="number"
                value={settings.delivery_fee}
                onChange={(e) => updateField("delivery_fee", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>

            <Field label="Delivery Time (minutes)">
              <input
                type="number"
                value={settings.delivery_time}
                onChange={(e) => updateField("delivery_time", e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
              />
            </Field>
          </div>
        </SectionCard>

        <SectionCard
          title="Payments"
          description="High-level operational payment switches for your restaurant."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Toggle
              label="Cash on Delivery (COD)"
              hint="Accept cash payment on delivery or pickup."
              checked={settings.cash}
              onChange={(e) => updateField("cash", e.target.checked)}
            />

            <Toggle
              label="Whish Money"
              hint="Enable Whish Money as a payment option."
              checked={settings.whish_money}
              onChange={(e) => updateField("whish_money", e.target.checked)}
            />

            <Toggle
              label="Card / Gateway"
              hint="Use this when the restaurant is ready for online gateway-based card payments."
              checked={settings.card_ready}
              onChange={(e) => updateField("card_ready", e.target.checked)}
            />
          </div>
        </SectionCard>

        {error && <div className="text-red-500">{error}</div>}
        {success && <div className="text-green-500">{success}</div>}

        <button className="rounded-2xl bg-[#14B8A6] px-6 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)]">
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </form>

      <SectionCard
        title="Notifications"
        description="Upload promotional stories that appear on your public menu for 24 hours."
      >
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-4">
            {storiesLoading ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                Loading stories...
              </div>
            ) : stories.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                No stories uploaded yet.
              </div>
            ) : (
              stories.map((story) => (
                <div
                  key={story.id}
                  className="rounded-[24px] border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 gap-4">
                      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        {story.image ? (
                          <img
                            src={story.image}
                            alt={story.caption || "Story"}
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>

                      <div className="min-w-0">
                        <h3 className="truncate text-lg font-black text-slate-900">
                          {story.caption || "Story"}
                        </h3>

                        <p className="mt-2 text-sm text-slate-600">
                          Expires: {formatDateTime(story.expires_at)}
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                          Created: {formatDateTime(story.created_at)}
                        </p>

                        <span
                          className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                            story.is_active
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {story.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteStory(story.id)}
                        disabled={storyDeletingId === story.id}
                        className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-600 shadow-sm transition hover:-translate-y-0.5 disabled:opacity-60"
                      >
                        {storyDeletingId === story.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleStorySubmit}
            className="rounded-[24px] border border-slate-200 bg-slate-50 p-5"
          >
            <div className="mb-5">
              <h3 className="text-lg font-black text-slate-900">
                Upload Story
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Add a new story image that will automatically expire after 24 hours.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <Field label="Story Image">
                <input
                  id="story-image-input"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setStoryImage(e.target.files?.[0] || null)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                />
              </Field>

              <Field label="Caption">
                <input
                  value={storyCaption}
                  onChange={(e) => setStoryCaption(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                  placeholder="Promotion, offer, or announcement"
                />
              </Field>
            </div>

            {storyError && (
              <div className="mt-4 text-sm text-red-500">{storyError}</div>
            )}

            {storySuccess && (
              <div className="mt-4 text-sm text-green-600">{storySuccess}</div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={storySaving}
                className="rounded-2xl bg-[#14B8A6] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)]"
              >
                {storySaving ? "Uploading..." : "Upload Story"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStoryImage(null);
                  setStoryCaption("");
                  setStorySuccess("");
                  setStoryError("");
                  const fileInput = document.getElementById("story-image-input");
                  if (fileInput) {
                    fileInput.value = "";
                  }
                }}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-sm"
              >
                Clear
              </button>
            </div>
          </form>
        </div>
      </SectionCard>

      <SectionCard
        title="Advanced Payments"
        description="Create, edit, activate, and delete restaurant payment methods."
      >
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-4">
            {paymentMethods.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                No payment methods found yet.
              </div>
            ) : (
              paymentMethods.map((method) => (
                <div
                  key={method.id}
                  className="rounded-[24px] border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-black text-slate-900">
                          {method.name}
                        </h3>
                        <PaymentMethodTypeLabel type={method.type} />
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                            method.is_active
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {method.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      {method.phone ? (
                        <p className="mt-2 text-sm text-slate-600">
                          Phone: {method.phone}
                        </p>
                      ) : null}

                      {method.account_name ? (
                        <p className="mt-1 text-sm text-slate-600">
                          Account Name: {method.account_name}
                        </p>
                      ) : null}

                      {method.account_number ? (
                        <p className="mt-1 text-sm text-slate-600">
                          Account Number: {method.account_number}
                        </p>
                      ) : null}

                      {method.payment_link ? (
                        <p className="mt-1 break-all text-sm text-slate-600">
                          Payment Link: {method.payment_link}
                        </p>
                      ) : null}

                      {method.instructions ? (
                        <p className="mt-2 text-sm text-slate-500">
                          {method.instructions}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(method)}
                        className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                      >
                        {method.is_active ? "Deactivate" : "Activate"}
                      </button>

                      <button
                        type="button"
                        onClick={() => startEditPayment(method)}
                        className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeletePayment(method.id)}
                        className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-600 shadow-sm transition hover:-translate-y-0.5"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handlePaymentSubmit}
            className="rounded-[24px] border border-slate-200 bg-slate-50 p-5"
          >
            <div className="mb-5">
              <h3 className="text-lg font-black text-slate-900">
                {editingPaymentId ? "Edit Payment Method" : "Add Payment Method"}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Configure COD, Whish Money, card/gateway, or manual payment methods.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <Field label="Name">
                <input
                  value={paymentForm.name}
                  onChange={(e) => updatePaymentForm("name", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                  placeholder="Whish Money"
                />
              </Field>

              <Field label="Type">
                <select
                  value={paymentForm.type}
                  onChange={(e) => updatePaymentForm("type", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                >
                  <option value="manual">Manual / Traditional</option>
                  <option value="cod">Cash on Delivery</option>
                  <option value="whish_money">Whish Money</option>
                  <option value="card">Card / Gateway</option>
                </select>
              </Field>

              <Field label="Phone">
                <input
                  value={paymentForm.phone}
                  onChange={(e) => updatePaymentForm("phone", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                  placeholder="03xxxxxx"
                />
              </Field>

              <Field label="Account Name">
                <input
                  value={paymentForm.account_name}
                  onChange={(e) => updatePaymentForm("account_name", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                  placeholder="Restaurant Name"
                />
              </Field>

              <Field label="Account Number">
                <input
                  value={paymentForm.account_number}
                  onChange={(e) => updatePaymentForm("account_number", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                  placeholder="IBAN / Account / Wallet Number"
                />
              </Field>

              <Field label="Payment Link">
                <input
                  value={paymentForm.payment_link}
                  onChange={(e) => updatePaymentForm("payment_link", e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                  placeholder="https://..."
                />
              </Field>

              <Field label="Instructions">
                <textarea
                  value={paymentForm.instructions}
                  onChange={(e) => updatePaymentForm("instructions", e.target.value)}
                  rows={4}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                  placeholder="Explain to the customer how to pay."
                />
              </Field>

              <Field label="Sort Order">
                <input
                  type="number"
                  value={paymentForm.sort_order}
                  onChange={(e) => updatePaymentForm("sort_order", Number(e.target.value))}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                />
              </Field>

              <Toggle
                label="Active"
                hint="Enable or disable this payment method."
                checked={paymentForm.is_active}
                onChange={(e) =>
                  updatePaymentForm("is_active", e.target.checked)
                }
              />
            </div>

            {paymentError && (
              <div className="mt-4 text-sm text-red-500">{paymentError}</div>
            )}

            {paymentSuccess && (
              <div className="mt-4 text-sm text-green-600">{paymentSuccess}</div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={paymentSaving}
                className="rounded-2xl bg-[#14B8A6] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)]"
              >
                {paymentSaving
                  ? "Saving..."
                  : editingPaymentId
                  ? "Update Payment Method"
                  : "Create Payment Method"}
              </button>

              <button
                type="button"
                onClick={resetPaymentForm}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-sm"
              >
                Clear
              </button>
            </div>
          </form>
        </div>
      </SectionCard>
    </div>
  );
}
