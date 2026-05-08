import { useEffect, useMemo, useState } from "react";
import {
  attachGroupsToItem,
  createOption,
  createOptionGroup,
  deleteOption,
  deleteOptionGroup,
  getItems,
  getOptionGroups,
  updateOption,
  updateOptionGroup,
} from "../../services/modifierService";
import { formatCurrency, resolveCurrencyCode } from "../../utils/currency";
import ConfirmDialog from "../../components/ui/ConfirmDialog";

function normalizeGroupsResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.groups)) return payload.groups;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.groups)) return payload.data.groups;
  return [];
}

function normalizeItemsResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  return [];
}

const emptyGroupForm = {
  name: "",
  is_required: false,
  min_select: 0,
  max_select: 1,
};

const emptyOptionForm = {
  group_id: "",
  name: "",
  price: 0,
};

export default function ModifiersPage() {
  const [groups, setGroups] = useState([]);
  const [items, setItems] = useState([]);
  const [currency, setCurrency] = useState(null);
  const [loading, setLoading] = useState(true);

  const [groupForm, setGroupForm] = useState(emptyGroupForm);
  const [optionForm, setOptionForm] = useState(emptyOptionForm);

  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editingOptionId, setEditingOptionId] = useState(null);

  const [attachForm, setAttachForm] = useState({
    item_id: "",
    group_ids: [],
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deleteTargetGroupId, setDeleteTargetGroupId] = useState(null);
  const [deleteTargetOptionId, setDeleteTargetOptionId] = useState(null);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [groupsRes, itemsRes] = await Promise.all([
        getOptionGroups(),
        getItems(),
      ]);

      setGroups(normalizeGroupsResponse(groupsRes));
      setItems(normalizeItemsResponse(itemsRes));
      setCurrency(resolveCurrencyCode(groupsRes?.currency, itemsRes?.currency));
    } catch (err) {
      console.error("Failed to load modifiers page data:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load modifiers data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function updateGroupField(key, value) {
    setGroupForm((prev) => ({
      ...prev,
      [key]: value,
    }));
    setError("");
    setSuccess("");
  }

  function updateOptionField(key, value) {
    setOptionForm((prev) => ({
      ...prev,
      [key]: value,
    }));
    setError("");
    setSuccess("");
  }

  function updateAttachField(key, value) {
    setAttachForm((prev) => ({
      ...prev,
      [key]: value,
    }));
    setError("");
    setSuccess("");
  }

  function resetGroupForm() {
    setGroupForm(emptyGroupForm);
    setEditingGroupId(null);
  }

  function resetOptionForm() {
    setOptionForm(emptyOptionForm);
    setEditingOptionId(null);
  }

  function startEditGroup(group) {
    setEditingGroupId(group.id);
    setGroupForm({
      name: group.name || "",
      is_required: Boolean(group.is_required),
      min_select: Number(group.min_select ?? 0),
      max_select: Number(group.max_select ?? 1),
    });
    setError("");
    setSuccess("");
  }

  function startEditOption(groupId, option) {
    setEditingOptionId(option.id);
    setOptionForm({
      group_id: String(groupId),
      name: option.name || "",
      price: Number(option.price ?? 0),
    });
    setError("");
    setSuccess("");
  }

  async function handleCreateOrUpdateGroup(e) {
    e.preventDefault();

    try {
      setError("");
      setSuccess("");

      const payload = {
        name: groupForm.name,
        is_required: Boolean(groupForm.is_required),
        min_select: Number(groupForm.min_select || 0),
        max_select: Number(groupForm.max_select || 1),
      };

      if (editingGroupId) {
        await updateOptionGroup(editingGroupId, payload);
        setSuccess("Option group updated successfully.");
      } else {
        await createOptionGroup(payload);
        setSuccess("Option group created successfully.");
      }

      resetGroupForm();
      await loadData();
    } catch (err) {
      console.error("Failed to save group:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to save option group."
      );
    }
  }

  async function handleCreateOrUpdateOption(e) {
    e.preventDefault();

    try {
      setError("");
      setSuccess("");

      const payload = {
        group_id: Number(optionForm.group_id),
        name: optionForm.name,
        price: Number(optionForm.price || 0),
      };

      if (editingOptionId) {
        await updateOption(editingOptionId, {
          name: payload.name,
          price: payload.price,
        });
        setSuccess("Option updated successfully.");
      } else {
        await createOption(payload);
        setSuccess("Option created successfully.");
      }

      resetOptionForm();
      await loadData();
    } catch (err) {
      console.error("Failed to save option:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to save option."
      );
    }
  }

  async function handleAttachGroups(e) {
    e.preventDefault();

    try {
      setError("");
      setSuccess("");

      await attachGroupsToItem(Number(attachForm.item_id), {
        group_ids: attachForm.group_ids.map((id) => Number(id)),
      });

      setSuccess("Groups attached to item successfully.");
      setAttachForm({
        item_id: "",
        group_ids: [],
      });

      await loadData();
    } catch (err) {
      console.error("Failed to attach groups:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to attach groups to item."
      );
    }
  }

  async function handleDeleteGroup(groupId) {
    try {
      setError("");
      setSuccess("");

      await deleteOptionGroup(groupId);

      if (editingGroupId === groupId) {
        resetGroupForm();
      }

      setSuccess("Option group deleted successfully.");
      await loadData();
    } catch (err) {
      console.error("Failed to delete group:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to delete option group."
      );
    }
  }

  async function handleDeleteOption(optionId) {
    try {
      setError("");
      setSuccess("");

      await deleteOption(optionId);

      if (editingOptionId === optionId) {
        resetOptionForm();
      }

      setSuccess("Option deleted successfully.");
      await loadData();
    } catch (err) {
      console.error("Failed to delete option:", err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to delete option."
      );
    }
  }

  function toggleGroupSelection(groupId) {
    setAttachForm((prev) => {
      const exists = prev.group_ids.includes(groupId);

      return {
        ...prev,
        group_ids: exists
          ? prev.group_ids.filter((id) => id !== groupId)
          : [...prev.group_ids, groupId],
      };
    });

    setError("");
    setSuccess("");
  }

  const groupedCount = useMemo(() => groups.length, [groups]);
  const optionsCount = useMemo(
    () => groups.reduce((sum, group) => sum + (group.options?.length || 0), 0),
    [groups]
  );
  const displayCurrency = resolveCurrencyCode(currency);

  if (loading) {
    return (
      <div className="osdoo-page-shell">
        <div className="space-y-5">
          <div className="h-36 rounded-2xl bg-white animate-pulse" />
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <div className="h-[360px] rounded-2xl bg-white animate-pulse" />
            <div className="h-[360px] rounded-2xl bg-white animate-pulse" />
            <div className="h-[360px] rounded-2xl bg-white animate-pulse" />
          </div>
          <div className="h-[300px] rounded-2xl bg-white animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="osdoo-page-shell">
      <ConfirmDialog
        open={deleteTargetGroupId !== null}
        title="Delete option group"
        message="Delete this option group?"
        confirmLabel="Delete group"
        danger
        onCancel={() => setDeleteTargetGroupId(null)}
        onConfirm={async () => {
          if (deleteTargetGroupId == null) return;
          await handleDeleteGroup(deleteTargetGroupId);
          setDeleteTargetGroupId(null);
        }}
      />
      <ConfirmDialog
        open={deleteTargetOptionId !== null}
        title="Delete option"
        message="Delete this option?"
        confirmLabel="Delete option"
        danger
        onCancel={() => setDeleteTargetOptionId(null)}
        onConfirm={async () => {
          if (deleteTargetOptionId == null) return;
          await handleDeleteOption(deleteTargetOptionId);
          setDeleteTargetOptionId(null);
        }}
      />

      <div className="space-y-5">
        <div className="osdoo-gradient-shell">
          <div className="osdoo-gradient-inner-dark px-6 py-7 sm:px-8 sm:py-8">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/60">
              Menu modifiers
            </p>
            <h1 className="mt-2 text-3xl font-black sm:text-4xl">
              Build advanced item options
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-white/80 sm:text-base">
              Create option groups like sauce, size, extras, and attach them to
              items so customers can customize meals professionally.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-[20px] border border-white/10 bg-white/10 p-4 backdrop-blur-md">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/55">
                  Groups
                </p>
                <p className="mt-2 text-2xl font-black text-white">
                  {groupedCount}
                </p>
              </div>

              <div className="rounded-[20px] border border-white/10 bg-white/10 p-4 backdrop-blur-md">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/55">
                  Options
                </p>
                <p className="mt-2 text-2xl font-black text-white">
                  {optionsCount}
                </p>
              </div>

              <div className="rounded-[20px] border border-white/10 bg-white/10 p-4 backdrop-blur-md">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/55">
                  Items
                </p>
                <p className="mt-2 text-2xl font-black text-white">
                  {items.length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-[var(--color-primary)]">
            {error}
          </div>
        ) : null}

        {success ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
            {success}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="osdoo-card p-6">
            <div className="mb-5">
              <h2 className="osdoo-section-title">
                {editingGroupId ? "Edit Group" : "Create Group"}
              </h2>
              <p className="osdoo-section-subtitle">
                Example: Size, Sauce, Extras, Cooking Level.
              </p>
            </div>

            <form onSubmit={handleCreateOrUpdateGroup} className="space-y-4">
              <div>
                <label className="osdoo-label">Group name</label>
                <input
                  type="text"
                  value={groupForm.name}
                  onChange={(e) => updateGroupField("name", e.target.value)}
                  placeholder="e.g. Sauce"
                  className="osdoo-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="osdoo-label">Min select</label>
                  <input
                    type="number"
                    min="0"
                    value={groupForm.min_select}
                    onChange={(e) =>
                      updateGroupField("min_select", e.target.value)
                    }
                    className="osdoo-input"
                  />
                </div>

                <div>
                  <label className="osdoo-label">Max select</label>
                  <input
                    type="number"
                    min="1"
                    value={groupForm.max_select}
                    onChange={(e) =>
                      updateGroupField("max_select", e.target.value)
                    }
                    className="osdoo-input"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <input
                  type="checkbox"
                  checked={groupForm.is_required}
                  onChange={(e) =>
                    updateGroupField("is_required", e.target.checked)
                  }
                />
                <span className="text-sm font-semibold text-slate-700">
                  Required selection
                </span>
              </label>

              <div className="flex flex-wrap gap-3">
                <button type="submit" className="osdoo-btn-accent flex-1">
                  {editingGroupId ? "Update Group" : "Create Group"}
                </button>

                {editingGroupId ? (
                  <button
                    type="button"
                    onClick={resetGroupForm}
                    className="osdoo-btn-secondary"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>
          </div>

          <div className="osdoo-card p-6">
            <div className="mb-5">
              <h2 className="osdoo-section-title">
                {editingOptionId ? "Edit Option" : "Add Option"}
              </h2>
              <p className="osdoo-section-subtitle">
                Add choices inside a group with optional extra price.
              </p>
            </div>

            <form onSubmit={handleCreateOrUpdateOption} className="space-y-4">
              <div>
                <label className="osdoo-label">Group</label>
                <select
                  value={optionForm.group_id}
                  onChange={(e) => updateOptionField("group_id", e.target.value)}
                  className="osdoo-input"
                  disabled={Boolean(editingOptionId)}
                >
                  <option value="">Select a group</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="osdoo-label">Option name</label>
                <input
                  type="text"
                  value={optionForm.name}
                  onChange={(e) => updateOptionField("name", e.target.value)}
                  placeholder="e.g. Extra Cheese"
                  className="osdoo-input"
                />
              </div>

              <div>
                <label className="osdoo-label">{`Extra price (${displayCurrency})`}</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={optionForm.price}
                  onChange={(e) => updateOptionField("price", e.target.value)}
                  className="osdoo-input"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button type="submit" className="osdoo-btn-primary flex-1">
                  {editingOptionId ? "Update Option" : "Add Option"}
                </button>

                {editingOptionId ? (
                  <button
                    type="button"
                    onClick={resetOptionForm}
                    className="osdoo-btn-secondary"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>
          </div>

          <div className="osdoo-card p-6">
            <div className="mb-5">
              <h2 className="osdoo-section-title">Attach to Item</h2>
              <p className="osdoo-section-subtitle">
                Select one item and connect the needed groups.
              </p>
            </div>

            <form onSubmit={handleAttachGroups} className="space-y-4">
              <div>
                <label className="osdoo-label">Item</label>
                <select
                  value={attachForm.item_id}
                  onChange={(e) => updateAttachField("item_id", e.target.value)}
                  className="osdoo-input"
                >
                  <option value="">Select an item</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="osdoo-label">Groups</label>
                <div className="space-y-2 max-h-52 overflow-auto pr-1">
                  {groups.length === 0 ? (
                    <div className="osdoo-card-soft px-4 py-4 text-sm text-slate-500">
                      No groups available yet.
                    </div>
                  ) : (
                    groups.map((group) => {
                      const checked = attachForm.group_ids.includes(group.id);

                      return (
                        <label
                          key={group.id}
                          className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleGroupSelection(group.id)}
                          />
                          <div>
                            <p className="text-sm font-black text-slate-900">
                              {group.name}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {group.is_required ? "Required" : "Optional"} • Min{" "}
                              {group.min_select} • Max {group.max_select}
                            </p>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <button type="submit" className="osdoo-btn-primary w-full">
                Attach Groups
              </button>
            </form>
          </div>
        </div>

        <div className="osdoo-card p-6">
          <div className="mb-5">
            <h2 className="osdoo-section-title">Current Modifier Groups</h2>
            <p className="osdoo-section-subtitle">
              Review all groups and their available options.
            </p>
          </div>

          {groups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
              <h3 className="text-lg font-black text-slate-900">
                No modifier groups yet
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Create your first group to start building advanced item choices.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {groups.map((group) => (
                <div
                  key={group.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-black text-slate-900">
                          {group.name}
                        </h3>

                        {group.is_required ? (
                          <span className="osdoo-badge-primary">Required</span>
                        ) : (
                          <span className="osdoo-badge-secondary">Optional</span>
                        )}
                      </div>

                      <p className="mt-2 text-sm text-slate-500">
                        Min {group.min_select} • Max {group.max_select}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => startEditGroup(group)}
                        className="osdoo-btn-secondary"
                      >
                        Edit Group
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTargetGroupId(group.id)}
                        className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-[var(--color-primary)] shadow-sm transition hover:-translate-y-0.5"
                      >
                        Delete Group
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    {group.options?.length > 0 ? (
                      group.options.map((option) => (
                        <div
                          key={option.id}
                          className="flex flex-col gap-3 rounded-2xl border border-white bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <span className="text-sm font-semibold text-slate-800">
                              {option.name}
                            </span>
                            <p className="mt-1 text-sm font-black text-slate-900">
                              {formatCurrency(Number(option.price || 0), displayCurrency)}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => startEditOption(group.id, option)}
                              className="osdoo-btn-secondary"
                            >
                              Edit Option
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeleteTargetOptionId(option.id)}
                              className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-[var(--color-primary)] shadow-sm transition hover:-translate-y-0.5"
                            >
                              Delete Option
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-4 text-sm text-slate-500">
                        No options inside this group yet.
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

