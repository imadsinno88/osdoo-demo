function asObject(value) {
  return value && typeof value === "object" ? value : {};
}

export function normalizeMaintenancePayload(source) {
  const root = asObject(source?.maintenance);
  const base = root.enabled !== undefined ? root : asObject(source);
  const enabled =
    base.enabled !== undefined
      ? base.enabled !== false
      : source?.maintenance_enabled === true;

  if (!enabled) {
    return null;
  }

  return {
    enabled: true,
    title: String(base.title || source?.maintenance_title || "").trim(),
    message: String(base.message || source?.maintenance_message || "").trim(),
    support_text: String(
      base.support_text || source?.maintenance_support_text || ""
    ).trim(),
    allow_admin_access:
      base.allow_admin_access !== undefined
        ? base.allow_admin_access !== false
        : source?.maintenance_allow_admin_access !== false,
    allow_owner_access:
      base.allow_owner_access !== undefined
        ? base.allow_owner_access === true
        : source?.maintenance_allow_owner_access === true,
    access_role: String(base.access_role || "").trim(),
  };
}

export function extractMaintenancePayload(error) {
  if (!error) {
    return null;
  }

  const responseData = error?.response?.data;
  const payload = normalizeMaintenancePayload(responseData);

  if (payload) {
    return payload;
  }

  if (error?.response?.status === 503) {
    return {
      enabled: true,
      title: "",
      message: String(responseData?.message || "").trim(),
      support_text: "",
      allow_admin_access: true,
      allow_owner_access: false,
      access_role: "",
    };
  }

  return null;
}
