import { useCallback, useEffect, useState } from "react";
import {
  createRestaurantDriver,
  deleteRestaurantDriver,
  listRestaurantDrivers,
  updateRestaurantDriver,
} from "../../services/restaurantDriverService";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";
import ConfirmDialog from "../../components/ui/ConfirmDialog";

function errorWith403Hint(err, fallback) {
  const base =
    err?.response?.data?.message || err?.message || fallback;
  if (err?.response?.status === 403) {
    return `${base} (Access denied—confirm your business is approved and you are on the owner account.)`;
  }
  return base;
}

const emptyCreate = {
  name: "",
  email: "",
  phone: "",
  password: "",
  password_confirmation: "",
};

function emptyEdit() {
  return {
    name: "",
    email: "",
    phone: "",
    password: "",
    password_confirmation: "",
  };
}

function ToggleSwitch({ checked, onChange, label, hint }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <span className="min-w-[4.5rem] text-xs font-bold text-slate-600">
        {label}
      </span>
      <span className="relative inline-block h-6 w-11 shrink-0">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span
          className="absolute inset-0 rounded-full bg-slate-200 transition peer-checked:bg-emerald-500"
          aria-hidden
        />
        <span
          className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5"
          aria-hidden
        />
      </span>
      {hint ? (
        <span className="text-[10px] text-slate-400">{hint}</span>
      ) : null}
    </label>
  );
}

function StatusPill({ on, onLabel, offLabel, tone = "emerald" }) {
  const onClass =
    tone === "amber"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : "border-emerald-200 bg-emerald-50 text-emerald-900";
  const offClass = "border-slate-200 bg-slate-100 text-slate-500";

  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
        on ? onClass : offClass
      }`}
    >
      {on ? onLabel : offLabel}
    </span>
  );
}

export default function DriversPage() {
  const [drivers, setDrivers] = useState([]);
  const [currency, setCurrency] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyCreate);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(() => emptyEdit());
  const [deleteTargetDriver, setDeleteTargetDriver] = useState(null);

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const { drivers: list, currency: responseCurrency } =
        await listRestaurantDrivers();
      setDrivers(list);
      setCurrency(resolveCurrencyCode(responseCurrency));
    } catch (e) {
      setError(
        errorWith403Hint(e, "Could not load drivers.")
      );
      setDrivers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function updateForm(key, value) {
    setForm((p) => ({ ...p, [key]: value }));
  }

  function openEdit(d) {
    setEditing(d);
    setEditForm({
      name: d.name || "",
      email: d.email || "",
      phone: d.phone || "",
      password: "",
      password_confirmation: "",
    });
    setError("");
  }

  function updateEditForm(key, value) {
    setEditForm((p) => ({ ...p, [key]: value }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await createRestaurantDriver({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        password: form.password,
        password_confirmation: form.password_confirmation,
      });
      setForm(emptyCreate);
      setMessage(
        "Driver created. They can sign in with the business login page."
      );
      await load();
    } catch (e) {
      setMessage("");
      setError(
        e?.response?.data?.message ||
          (e?.response?.data?.errors &&
            Object.values(e.response.data.errors).flat().join(" ")) ||
          e?.message ||
          "Could not create driver."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleEditSave(e) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const body = {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim() || null,
      };
      if (editForm.password && editForm.password.length > 0) {
        body.password = editForm.password;
        body.password_confirmation = editForm.password_confirmation;
      }
      await updateRestaurantDriver(editing.id, body);
      setEditing(null);
      setMessage("Driver updated.");
      await load();
    } catch (e) {
      setError(
        e?.response?.data?.message ||
          (e?.response?.data?.errors &&
            Object.values(e.response.data.errors).flat().join(" ")) ||
          e?.message ||
          "Could not update driver."
      );
    } finally {
      setSaving(false);
    }
  }

  async function patchDriver(id, body) {
    setError("");
    setMessage("");
    try {
      await updateRestaurantDriver(id, body);
      await load();
    } catch (e) {
      setError(
        e?.response?.data?.message || e?.message || "Could not update driver."
      );
    }
  }

  async function handleDelete(d) {
    setDeletingId(d.id);
    setError("");
    setMessage("");
    try {
      await deleteRestaurantDriver(d.id);
      setMessage("Driver removed.");
      if (editing?.id === d.id) setEditing(null);
      await load();
    } catch (e) {
      setError(
        e?.response?.data?.message || e?.message || "Could not remove driver."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(deleteTargetDriver)}
        title="Remove driver"
        message={
          deleteTargetDriver
            ? `Remove ${deleteTargetDriver.name || "this driver"}? Their login will be deleted. Orders keep the saved name and phone on the ticket; only the account link is cleared.`
            : ""
        }
        confirmLabel="Remove"
        danger
        busy={deletingId !== null}
        onCancel={() => setDeleteTargetDriver(null)}
        onConfirm={async () => {
          if (!deleteTargetDriver) return;
          await handleDelete(deleteTargetDriver);
          setDeleteTargetDriver(null);
        }}
      />

      <div>
        <h1 className="text-2xl font-black text-slate-900">Drivers</h1>
        <p className="mt-1 text-sm text-slate-500">
          Add and manage delivery drivers. Inactive drivers cannot sign in;
          unavailable drivers are skipped by automatic assignment.
        </p>
      </div>

      {message ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {error}
        </p>
      ) : null}

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-sm font-extrabold text-slate-800">Add driver</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="text-xs font-bold text-slate-500">Name</span>
            <input
              required
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
              value={form.name}
              onChange={(e) => updateForm("name", e.target.value)}
            />
          </label>
          <label className="block text-sm">
            <span className="text-xs font-bold text-slate-500">Email</span>
            <input
              required
              type="email"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
              value={form.email}
              onChange={(e) => updateForm("email", e.target.value)}
            />
          </label>
          <label className="block text-sm">
            <span className="text-xs font-bold text-slate-500">
              Phone (optional)
            </span>
            <input
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
              value={form.phone}
              onChange={(e) => updateForm("phone", e.target.value)}
            />
          </label>
          <div />
          <label className="block text-sm">
            <span className="text-xs font-bold text-slate-500">Password</span>
            <input
              required
              type="password"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
              value={form.password}
              onChange={(e) => updateForm("password", e.target.value)}
            />
          </label>
          <label className="block text-sm">
            <span className="text-xs font-bold text-slate-500">
              Confirm password
            </span>
            <input
              required
              type="password"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
              value={form.password_confirmation}
              onChange={(e) =>
                updateForm("password_confirmation", e.target.value)
              }
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="mt-4 inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60"
        >
          {saving ? "Creating…" : "Create driver"}
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-extrabold text-slate-800">Your drivers</h2>
        {loading ? (
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        ) : drivers.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No drivers yet.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {drivers.map((d) => (
              <li
                key={d.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900">{d.name}</p>
                    <p className="truncate text-xs text-slate-500">{d.email}</p>
                    <p className="mt-1 text-sm text-slate-700">
                      {d.phone || "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {Number(d.deliveries_count || 0)} completed deliveries ·{" "}
                      {formatCurrency(
                        Number(d.earnings_total || 0),
                        resolveCurrencyCode(d?.currency, currency)
                      )}{" "}
                      total earnings
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <StatusPill
                        on={Boolean(d.is_active)}
                        onLabel="Active"
                        offLabel="Inactive"
                        tone="emerald"
                      />
                      <StatusPill
                        on={Boolean(d.is_available)}
                        onLabel="Available"
                        offLabel="Unavailable"
                        tone="amber"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 sm:items-end">
                    <div className="flex flex-col gap-2 sm:items-end">
                      <ToggleSwitch
                        label="Active"
                        checked={Boolean(d.is_active)}
                        onChange={(v) => patchDriver(d.id, { is_active: v })}
                        hint="Login"
                      />
                      <ToggleSwitch
                        label="Available"
                        checked={Boolean(d.is_available)}
                        onChange={(v) => patchDriver(d.id, { is_available: v })}
                        hint="Auto-assign"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openEdit(d)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-800"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === d.id}
                        onClick={() => setDeleteTargetDriver(d)}
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-800 disabled:opacity-60"
                      >
                        {deletingId === d.id ? "Removing…" : "Remove"}
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-driver-title"
          >
            <h2
              id="edit-driver-title"
              className="text-lg font-black text-slate-900"
            >
              Edit driver
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Leave password blank to keep the current password. Email must stay
              unique.
            </p>
            <form onSubmit={handleEditSave} className="mt-4 space-y-3">
              <label className="block text-sm">
                <span className="text-xs font-bold text-slate-500">Name</span>
                <input
                  required
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  value={editForm.name}
                  onChange={(e) => updateEditForm("name", e.target.value)}
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-bold text-slate-500">Email</span>
                <input
                  required
                  type="email"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  value={editForm.email}
                  onChange={(e) => updateEditForm("email", e.target.value)}
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-bold text-slate-500">
                  Phone (optional)
                </span>
                <input
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  value={editForm.phone}
                  onChange={(e) => updateEditForm("phone", e.target.value)}
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-bold text-slate-500">
                  New password (optional)
                </span>
                <input
                  type="password"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  value={editForm.password}
                  onChange={(e) => updateEditForm("password", e.target.value)}
                  autoComplete="new-password"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-bold text-slate-500">
                  Confirm new password
                </span>
                <input
                  type="password"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  value={editForm.password_confirmation}
                  onChange={(e) =>
                    updateEditForm("password_confirmation", e.target.value)
                  }
                  autoComplete="new-password"
                />
              </label>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-extrabold text-white disabled:opacity-60"
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
