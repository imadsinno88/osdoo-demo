import api from "./api";

export const DEFAULT_SYSTEM_SETTINGS = {
  app_name: "Platform",
  support_email: "",
  currency: "USD",
  timezone: "UTC",
};

function normalizeSystemSettings(settings) {
  return {
    ...DEFAULT_SYSTEM_SETTINGS,
    ...(settings || {}),
    app_name:
      String(settings?.app_name || "").trim() ||
      DEFAULT_SYSTEM_SETTINGS.app_name,
    currency:
      String(settings?.currency || "").trim() ||
      DEFAULT_SYSTEM_SETTINGS.currency,
    timezone:
      String(settings?.timezone || "").trim() ||
      DEFAULT_SYSTEM_SETTINGS.timezone,
  };
}

export async function getAdminSystemSettings() {
  const response = await api.get("/admin/system-settings");
  return normalizeSystemSettings(response?.data?.settings);
}

export async function updateAdminSystemSettings(payload) {
  const response = await api.put("/admin/system-settings", payload);
  return normalizeSystemSettings(response?.data?.settings);
}
