import api from "./api";

export async function listBusinessBackups() {
  const response = await api.get("/business/backups");
  return Array.isArray(response?.data?.backups) ? response.data.backups : [];
}

export async function createBusinessBackup(payload = {}) {
  const response = await api.post("/business/backups/create", payload);
  return response?.data || {};
}

export async function restoreBusinessBackup(id, payload = {}) {
  const response = await api.post(`/business/backups/restore/${id}`, payload);
  return response?.data || {};
}

export async function restoreBusinessBackupUpload(file, payload = {}) {
  const form = new FormData();
  form.append("backup_file", file);
  Object.entries(payload || {}).forEach(([key, value]) => {
    form.append(key, value);
  });
  const response = await api.post("/business/backups/restore-upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response?.data || {};
}

export async function downloadBusinessBackup(id) {
  const response = await api.get(`/business/backups/download/${id}`, {
    responseType: "blob",
  });

  const fallbackName = `business-backup-${id}.zip`;
  const disposition = String(response?.headers?.["content-disposition"] || "");
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackName;

  const url = window.URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function deleteBusinessBackup(id) {
  const response = await api.delete(`/business/backups/${id}`);
  return response?.data || {};
}

export async function updateBusinessSystem(payload = {}) {
  const response = await api.post("/business/system/update", payload);
  return response?.data || {};
}
