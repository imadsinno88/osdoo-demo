import api from "./api";

export async function listAdminBackups() {
  const response = await api.get("/admin/backups");
  return Array.isArray(response?.data?.backups) ? response.data.backups : [];
}

export async function createAdminBackup() {
  const response = await api.post("/admin/backups/create");
  return response?.data || {};
}

export async function restoreAdminBackup(id, payload = {}) {
  const response = await api.post(`/admin/backups/restore/${id}`, payload);
  return response?.data || {};
}

export async function uploadAdminSystemUpdate(file, payload = {}) {
  const form = new FormData();
  form.append("update_zip", file);
  Object.entries(payload || {}).forEach(([key, value]) => {
    form.append(key, value);
  });

  const response = await api.post("/admin/system/update", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response?.data || {};
}
