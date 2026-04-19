import { useEffect, useState } from "react";
import VerifiedBadge from "../../components/VerifiedBadge";
import { PLANS, getPlanById } from "../../constants/plansCatalog";
import { usePlatformBranding } from "../../hooks/usePlatformBranding";
import {
  createRestaurant,
  deleteRestaurant,
  getAdminRestaurants,
  toggleRestaurant,
  updateRestaurant,
  updateRestaurantPlan,
  verifyRestaurant,
} from "../../services/adminService";

const defaultForm = {
  name: "",
  slug: "",
  email: "",
  phone: "",
  owner_name: "",
  owner_email: "",
  owner_password: "",
  plan: "free",
  is_active: true,
  is_verified: false,
};

const inputClass =
  "w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100";

const PLAN_BADGE_BY_TONE = {
  slate: "border-slate-200 bg-slate-50 text-slate-700",
  cyan: "border-cyan-200 bg-cyan-50 text-cyan-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
};

function formatMoney(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function formatPlanMonthlyPrice(monthlyPrice) {
  const amount = Number(monthlyPrice);
  if (Number.isNaN(amount)) return "--";
  if (amount <= 0) return "Free";
  return `$${amount}/mo`;
}

function formatDate(value) {
  if (!value) return "--";

  try {
    return new Date(value).toLocaleDateString();
  } catch {
    return value;
  }
}

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback;
}

function getFormFromRestaurant(restaurant) {
  if (!restaurant) {
    return { ...defaultForm };
  }

  return {
    name: restaurant.name || "",
    slug: restaurant.slug || "",
    email: restaurant.email || "",
    phone: restaurant.phone || "",
    owner_name:
      restaurant.owner_name && restaurant.owner_name !== "Unassigned"
        ? restaurant.owner_name
        : "",
    owner_email: restaurant.owner_email || "",
    owner_password: "",
    plan: restaurant.plan || "free",
    is_active: Boolean(restaurant.is_active),
    is_verified: Boolean(restaurant.is_verified),
  };
}

function cleanNullable(value) {
  const cleaned = String(value || "").trim();
  return cleaned || "";
}

function buildPayload(form, mode) {
  const payload = {
    name: cleanNullable(form.name),
    slug: cleanNullable(form.slug),
    email: cleanNullable(form.email),
    phone: cleanNullable(form.phone),
    owner_name: cleanNullable(form.owner_name),
    owner_email: cleanNullable(form.owner_email),
    plan: form.plan,
    is_active: Boolean(form.is_active),
    is_verified: Boolean(form.is_verified),
  };

  if (mode === "create") {
    payload.owner_password = form.owner_password;
  }

  return payload;
}

function PlanBadge({ plan }) {
  const slug = String(plan || "free").toLowerCase();
  const def = getPlanById(slug);
  const tone = def?.tone && PLAN_BADGE_BY_TONE[def.tone] ? def.tone : "slate";
  const badgeClass = PLAN_BADGE_BY_TONE[tone];
  const displayLabel = def?.label ?? slug;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-black uppercase tracking-wide ${badgeClass}`}
    >
      {displayLabel}
    </span>
  );
}

function StatusBadge({ active }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-black uppercase tracking-wide ${
        active
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      {active ? "Active" : "Disabled"}
    </span>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      <div className="text-xs font-black uppercase tracking-[0.14em] text-slate-400">
        {label}
      </div>
      <div className="mt-1 text-lg font-black text-slate-900">{value}</div>
    </div>
  );
}

function FormField({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder = "",
}) {
  return (
    <label className="space-y-2">
      <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        placeholder={placeholder}
        className={inputClass}
      />
    </label>
  );
}

function ToggleField({ label, description, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      <span>
        <span className="block text-sm font-black text-slate-900">{label}</span>
        <span className="mt-1 block text-xs font-medium text-slate-500">
          {description}
        </span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
      />
    </label>
  );
}

function RestaurantModal({
  mode,
  form,
  error,
  saving,
  onChange,
  onClose,
  onSubmit,
  platformName,
}) {
  const isCreate = mode === "create";
  const selectedPlanDef = getPlanById(form.plan);
  const selectedPlanPrice = formatPlanMonthlyPrice(selectedPlanDef?.monthlyPrice);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-[32px] border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-600">
              {platformName} Admin
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900">
              {isCreate ? "Add Restaurant" : "Edit Restaurant"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Manage restaurant profile, owner details, plan, and status.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            Close
          </button>
        </div>

        {error ? (
          <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        ) : null}

        <form className="mt-6 space-y-5" onSubmit={onSubmit}>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              label="Restaurant Name"
              value={form.name}
              required
              onChange={(value) => onChange("name", value)}
            />

            <FormField
              label="Slug"
              value={form.slug}
              placeholder="Auto-generated if empty"
              onChange={(value) => onChange("slug", value)}
            />

            <FormField
              label="Restaurant Email"
              type="email"
              value={form.email}
              onChange={(value) => onChange("email", value)}
            />

            <FormField
              label="Phone"
              value={form.phone}
              onChange={(value) => onChange("phone", value)}
            />

            <FormField
              label="Owner Name"
              value={form.owner_name}
              onChange={(value) => onChange("owner_name", value)}
            />

            <FormField
              label="Owner Email"
              type="email"
              value={form.owner_email}
              onChange={(value) => onChange("owner_email", value)}
            />

            {isCreate ? (
              <FormField
                label="Owner Password"
                type="password"
                value={form.owner_password}
                placeholder="Required if owner email is set"
                onChange={(value) => onChange("owner_password", value)}
              />
            ) : null}

            <label className="space-y-2 md:col-span-2">
              <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                Plan
              </span>
              <select
                value={form.plan}
                onChange={(event) => onChange("plan", event.target.value)}
                className={inputClass}
              >
                {PLANS.map((planDef) => (
                  <option key={planDef.id} value={planDef.id}>
                    {planDef.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] leading-relaxed text-slate-400">
                {selectedPlanDef?.shortDescription
                  ? `${selectedPlanDef.shortDescription} `
                  : ""}
                {selectedPlanDef ? `Current price: ${selectedPlanPrice}. ` : ""}
                The plan updates when you save this form—confirm the intended
                tier before switching.
              </p>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <ToggleField
              label="Active"
              description="Allows this restaurant to operate."
              checked={form.is_active}
              onChange={(value) => onChange("is_active", value)}
            />

            <ToggleField
              label="Verified"
              description={`Controls the ${platformName} verification badge.`}
              checked={form.is_verified}
              onChange={(value) => onChange("is_verified", value)}
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-2xl bg-teal-600 px-5 py-3 text-sm font-black text-white shadow-[0_14px_30px_rgba(20,184,166,0.24)] transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : isCreate
                  ? "Create Restaurant"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminRestaurantsPage() {
  const { platformName } = usePlatformBranding();
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [modalMode, setModalMode] = useState(null);
  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [formError, setFormError] = useState("");

  async function loadRestaurants() {
    try {
      setLoading(true);
      setError("");
      const data = await getAdminRestaurants();
      setRestaurants(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Failed to load restaurants."));
      setRestaurants([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRestaurants();
  }, []);

  function openCreateModal() {
    setModalMode("create");
    setSelectedRestaurant(null);
    setForm(getFormFromRestaurant(null));
    setFormError("");
    setMessage("");
  }

  function openEditModal(restaurant) {
    setModalMode("edit");
    setSelectedRestaurant(restaurant);
    setForm(getFormFromRestaurant(restaurant));
    setFormError("");
    setMessage("");
  }

  function closeModal() {
    setModalMode(null);
    setSelectedRestaurant(null);
    setForm(getFormFromRestaurant(null));
    setFormError("");
  }

  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setActionLoadingId("form");
      setFormError("");
      setError("");
      setMessage("");

      const payload = buildPayload(form, modalMode);

      if (modalMode === "create") {
        const response = await createRestaurant(payload);
        setMessage(response?.message || "Restaurant created successfully.");
      }

      if (modalMode === "edit" && selectedRestaurant) {
        const response = await updateRestaurant(selectedRestaurant.id, payload);
        setMessage(response?.message || "Restaurant updated successfully.");
      }

      closeModal();
      await loadRestaurants();
    } catch (err) {
      console.error(err);
      setFormError(getErrorMessage(err, "Failed to save restaurant."));
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleDelete(restaurant) {
    const confirmed = window.confirm(
      `Delete ${restaurant.name}? This is only allowed when the restaurant has no orders.`
    );

    if (!confirmed) return;

    try {
      setActionLoadingId(restaurant.id);
      setError("");
      setMessage("");
      const response = await deleteRestaurant(restaurant.id);
      setMessage(response?.message || "Restaurant deleted successfully.");
      await loadRestaurants();
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Failed to delete restaurant."));
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleToggle(id) {
    try {
      setActionLoadingId(id);
      setError("");
      setMessage("");
      const response = await toggleRestaurant(id);
      setMessage(response?.message || "Restaurant status updated.");
      await loadRestaurants();
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Failed to update restaurant."));
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleVerify(id) {
    try {
      setActionLoadingId(id);
      setError("");
      setMessage("");
      const response = await verifyRestaurant(id);
      setMessage(response?.message || "Restaurant verification updated.");
      await loadRestaurants();
    } catch (err) {
      console.error(err);
      setError(
        getErrorMessage(err, "Failed to update restaurant verification.")
      );
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handlePlanChange(id, plan) {
    try {
      setActionLoadingId(id);
      setError("");
      setMessage("");
      const response = await updateRestaurantPlan(id, plan);
      setMessage(response?.message || "Restaurant plan updated.");
      await loadRestaurants();
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Failed to update plan."));
    } finally {
      setActionLoadingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {modalMode ? (
        <RestaurantModal
          mode={modalMode}
          form={form}
          error={formError}
          saving={actionLoadingId === "form"}
          onChange={updateForm}
          onClose={closeModal}
          onSubmit={handleSubmit}
          platformName={platformName}
        />
      ) : null}

      <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-600">
              Super Admin
            </p>
            <h2 className="mt-2 text-3xl font-black text-slate-900">
              Restaurants
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Add restaurants, update profiles, manage plans, and control
              {platformName} status.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center rounded-2xl bg-teal-600 px-5 py-3 text-sm font-black text-white shadow-[0_14px_30px_rgba(20,184,166,0.24)] transition hover:bg-teal-700"
          >
            Add Restaurant
          </button>
        </div>
      </div>

      {message ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {message}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-[32px] border border-slate-200 bg-white p-5 shadow-[0_18px_45px_rgba(15,23,42,0.06)] sm:p-6">
        {loading ? (
          <p className="text-sm font-semibold text-slate-500">
            Loading restaurants...
          </p>
        ) : restaurants.length === 0 ? (
          <p className="text-sm font-semibold text-slate-500">
            No restaurants found.
          </p>
        ) : (
          <div className="space-y-4">
            {restaurants.map((restaurant) => {
              const isBusy = actionLoadingId === restaurant.id;
              const rowPlanDef = getPlanById(restaurant.plan || "free");
              const rowPlanPrice = formatPlanMonthlyPrice(rowPlanDef?.monthlyPrice);

              return (
                <div
                  key={restaurant.id}
                  className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_14px_36px_rgba(15,23,42,0.05)]"
                >
                  <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px_230px] xl:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="min-w-0 break-words text-xl font-black text-slate-900">
                          {restaurant.name}
                        </h3>

                        {restaurant.is_verified ? (
                          <span
                            className="inline-flex shrink-0 items-center leading-none"
                            title={`Verified by ${platformName}`}
                          >
                            <VerifiedBadge size={13} glow={false} />
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <StatusBadge active={restaurant.is_active} />
                        <PlanBadge plan={restaurant.plan} />
                      </div>

                      <div className="mt-4 grid gap-x-5 gap-y-2 text-sm text-slate-500 sm:grid-cols-2">
                        <div>
                          <span className="font-bold text-slate-600">
                            Owner:
                          </span>{" "}
                          {restaurant.owner_name || "Unassigned"}
                        </div>
                        <div>
                          <span className="font-bold text-slate-600">
                            Created:
                          </span>{" "}
                          {formatDate(restaurant.created_at)}
                        </div>
                        <div>
                          <span className="font-bold text-slate-600">
                            Slug:
                          </span>{" "}
                          {restaurant.slug || "--"}
                        </div>
                        <div>
                          <span className="font-bold text-slate-600">
                            Email:
                          </span>{" "}
                          {restaurant.email || "--"}
                        </div>
                        <div>
                          <span className="font-bold text-slate-600">
                            Owner Email:
                          </span>{" "}
                          {restaurant.owner_email || "--"}
                        </div>
                        <div>
                          <span className="font-bold text-slate-600">
                            Phone:
                          </span>{" "}
                          {restaurant.phone || "--"}
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
                      <StatCard
                        label="Orders"
                        value={restaurant.orders_count ?? 0}
                      />
                      <StatCard
                        label="Users"
                        value={restaurant.users_count ?? 0}
                      />
                      <StatCard
                        label="Revenue"
                        value={formatMoney(restaurant.revenue)}
                      />
                    </div>

                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(restaurant)}
                          disabled={isBusy}
                          className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(restaurant)}
                          disabled={isBusy}
                          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 shadow-sm transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Delete
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggle(restaurant.id)}
                        disabled={isBusy}
                        className={`w-full rounded-2xl px-4 py-2.5 text-sm font-black text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          restaurant.is_active
                            ? "bg-red-600 hover:bg-red-700"
                            : "bg-emerald-600 hover:bg-emerald-700"
                        }`}
                      >
                        {isBusy
                          ? "Saving..."
                          : restaurant.is_active
                            ? "Disable Restaurant"
                            : "Enable Restaurant"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleVerify(restaurant.id)}
                        disabled={isBusy}
                        className={`w-full rounded-2xl px-4 py-2.5 text-sm font-black text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          restaurant.is_verified
                            ? "bg-slate-700 hover:bg-slate-800"
                            : "bg-teal-600 hover:bg-teal-700"
                        }`}
                      >
                        {isBusy
                          ? "Saving..."
                          : restaurant.is_verified
                            ? "Remove Verification"
                            : "Verify Restaurant"}
                      </button>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                          Plan
                        </label>
                        <p className="text-[11px] leading-relaxed text-slate-400">
                          {rowPlanDef?.shortDescription
                            ? `${rowPlanDef.shortDescription} `
                            : ""}
                          {rowPlanDef ? `Current price: ${rowPlanPrice}. ` : ""}
                          Changes apply as soon as you pick a plan—confirm the
                          intended tier before switching.
                        </p>
                        <select
                          value={restaurant.plan || "free"}
                          onChange={(event) =>
                            handlePlanChange(restaurant.id, event.target.value)
                          }
                          disabled={isBusy}
                          className={inputClass}
                          aria-label={`Plan for ${restaurant.name}`}
                        >
                          {PLANS.map((planDef) => (
                            <option key={planDef.id} value={planDef.id}>
                              {planDef.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
