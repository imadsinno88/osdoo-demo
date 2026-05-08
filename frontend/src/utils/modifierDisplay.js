import { formatCurrency } from "./currency";

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatMoney(value, currency) {
  return formatCurrency(toNumber(value), currency);
}

function getTextValue(...values) {
  for (const value of values) {
    if (value === null || value === undefined) continue;

    if (typeof value === "string" || typeof value === "number") {
      const text = String(value).trim();
      if (text && text !== "[object Object]") {
        return text;
      }
      continue;
    }

    if (typeof value === "object") {
      const nested = getTextValue(
        value.name,
        value.label,
        value.title,
        value.option_name,
        value.modifier_name
      );

      if (nested) return nested;
    }
  }

  return "";
}

function isExplicitlyUnselected(option) {
  if (!option || typeof option !== "object") return false;

  return (
    option.selected === false ||
    option.is_selected === false ||
    option.checked === false ||
    option.isChecked === false ||
    option.value === false
  );
}

function looksLikeGroupDefinition(option) {
  if (!option || typeof option !== "object") return false;

  return (
    Array.isArray(option.options) ||
    Array.isArray(option.items) ||
    Array.isArray(option.values) ||
    option.min_select !== undefined ||
    option.max_select !== undefined ||
    option.is_required !== undefined
  );
}

function getOptionName(option) {
  if (typeof option !== "object") {
    return String(option || "").trim();
  }

  return getTextValue(
    option.option_name,
    option.name,
    option.label,
    option.title,
    option.modifier_name
  );
}

function getGroupLabel(option) {
  if (!option || typeof option !== "object") return "";

  return getTextValue(
    option.group_name,
    option.group_label,
    option.group_title,
    option.groupName,
    option.option_group_name,
    option.option_group_label,
    option.option_group_title,
    option.modifier_group_name,
    option.modifier_group_label,
    option.modifier_group_title,
    option.option_group,
    option.modifier_group,
    option.group
  );
}

function normalizePriceLabel(optionName, option, currency) {
  const price = toNumber(option?.price || option?.amount || option?.extra_price || 0);
  if (price <= 0) return optionName;
  return `${optionName} + ${formatMoney(price, currency)}`;
}

function collectOptionEntries(item) {
  const entries = [];
  const groupedLists = [
    item?.selected_option_groups,
    item?.option_groups,
    item?.modifier_groups,
    item?.groups,
  ];
  const directLists = [
    item?.selected_options,
    item?.order_item_options,
    item?.options,
    item?.selected_modifiers,
    item?.modifiers,
    item?.extras,
  ];

  groupedLists
    .filter(Array.isArray)
    .flatMap((groups) => groups)
    .forEach((group) => {
      const inheritedGroupLabel = getTextValue(
        group?.group_name,
        group?.group_label,
        group?.name,
        group?.label,
        group?.title
      );
      const groupedOptions = [
        group?.options,
        group?.selected_options,
        group?.order_item_options,
        group?.modifiers,
        group?.items,
        group?.values,
      ]
        .filter(Array.isArray)
        .flatMap((options) => options);

      groupedOptions.forEach((option) => {
        entries.push({
          option,
          inheritedGroupLabel,
        });
      });
    });

  directLists
    .filter(Array.isArray)
    .flatMap((options) => options)
    .forEach((option) => {
      entries.push({
        option,
        inheritedGroupLabel: "",
      });
    });

  return entries;
}

export function normalizeModifiers(item) {
  const currency =
    item?.currency ||
    item?.order_currency ||
    item?.payment_transaction?.currency ||
    null;
  const normalizedGroups = [];

  collectOptionEntries(item).forEach(({ option, inheritedGroupLabel }) => {
    if (option === null || option === undefined) return;
    if (isExplicitlyUnselected(option)) return;
    if (looksLikeGroupDefinition(option)) return;

    const optionName = getOptionName(option);
    if (!optionName) return;

    const optionLabel =
      typeof option === "object"
        ? normalizePriceLabel(optionName, option, currency)
        : optionName;
    const groupLabel =
      (typeof option === "object" ? getGroupLabel(option) : "") || inheritedGroupLabel || "";
    const existingGroup = normalizedGroups.find(
      (group) => group.group_label === groupLabel
    );

    if (existingGroup) {
      if (!existingGroup.items.includes(optionLabel)) {
        existingGroup.items.push(optionLabel);
      }
      return;
    }

    normalizedGroups.push({
      group_label: groupLabel,
      items: [optionLabel],
    });
  });

  return normalizedGroups.filter((group) => Array.isArray(group.items) && group.items.length > 0);
}

export function renderModifiers(groups) {
  if (!Array.isArray(groups) || groups.length === 0) return "";

  return groups
    .map((group) => {
      const items = Array.isArray(group.items) ? group.items.filter(Boolean) : [];
      if (items.length === 0) return "";

      const label = String(group.group_label || "").trim();
      if (label) {
        return `${label}: ${items.join(" • ")}`;
      }

      return items.join(" • ");
    })
    .filter(Boolean)
    .join(" | ");
}
