import api from "./api";

function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

function fileNameFromDisposition(disposition, fallback) {
  const value = String(disposition || "");
  const utf8 = value.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1]);
    } catch {
      return utf8[1];
    }
  }

  const ascii = value.match(/filename="?([^"]+)"?/i);
  if (ascii?.[1]) {
    return ascii[1];
  }

  return fallback;
}

export async function exportBusinessData(type, format = "json") {
  const safeType = String(type || "").trim().toLowerCase();
  const safeFormat = String(format || "json").trim().toLowerCase() === "csv" ? "csv" : "json";
  const response = await api.get(`/business/export/${safeType}`, {
    params: { format: safeFormat },
    responseType: "blob",
  });

  const fallback = `${safeType}-export.${safeFormat}`;
  const filename = fileNameFromDisposition(
    response?.headers?.["content-disposition"],
    fallback
  );
  downloadBlob(response.data, filename);
}

export async function importBusinessData(type, file, mode = "append") {
  const safeType = String(type || "").trim().toLowerCase();
  const safeMode = String(mode || "").trim().toLowerCase() === "replace"
    ? "replace"
    : "append";

  const form = new FormData();
  form.append("file", file);
  form.append("mode", safeMode);

  const response = await api.post(`/business/import/${safeType}`, form, {
    params: { mode: safeMode },
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return response?.data || {};
}

export async function downloadBusinessReport(range = "daily", format = "pdf") {
  const safeRange = ["daily", "monthly", "quarterly"].includes(String(range || "").toLowerCase())
    ? String(range).toLowerCase()
    : "daily";
  const safeFormat = String(format || "").toLowerCase() === "json" ? "json" : "pdf";

  if (safeFormat === "json") {
    const response = await api.get("/business/reports", {
      params: { range: safeRange, format: "json" },
    });
    return response?.data || {};
  }

  const response = await api.get("/business/reports", {
    params: { range: safeRange, format: "pdf" },
    responseType: "blob",
  });
  const filename = fileNameFromDisposition(
    response?.headers?.["content-disposition"],
    `business-report-${safeRange}.pdf`
  );
  downloadBlob(response.data, filename);
  return { success: true };
}

export async function downloadAdminReport(range = "daily", format = "pdf") {
  const safeRange = ["daily", "monthly", "quarterly"].includes(String(range || "").toLowerCase())
    ? String(range).toLowerCase()
    : "daily";
  const safeFormat = String(format || "").toLowerCase() === "json" ? "json" : "pdf";

  if (safeFormat === "json") {
    const response = await api.get("/admin/reports", {
      params: { range: safeRange, format: "json" },
    });
    return response?.data || {};
  }

  const response = await api.get("/admin/reports", {
    params: { range: safeRange, format: "pdf" },
    responseType: "blob",
  });
  const filename = fileNameFromDisposition(
    response?.headers?.["content-disposition"],
    `admin-report-${safeRange}.pdf`
  );
  downloadBlob(response.data, filename);
  return { success: true };
}
