import api from "./api";

export async function getDashboardSummary() {
  try {
    const response = await api.get("/dashboard/summary");
    return response.data.data || response.data;
  } catch (error) {
    console.error("Dashboard summary error:", error);
    throw error;
  }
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

export async function exportAnalyticsPdf(range = "daily") {
  const safeRange = ["daily", "monthly", "quarterly"].includes(
    String(range || "").toLowerCase()
  )
    ? String(range).toLowerCase()
    : "daily";

  const dateLabel = new Date().toISOString().slice(0, 10);
  const fallbackName = `analytics-${dateLabel}.pdf`;

  const response = await api.get("/analytics/export", {
    params: { range: safeRange },
    responseType: "blob",
  });

  const contentType = String(response?.headers?.["content-type"] || "").toLowerCase();
  if (contentType.includes("application/json")) {
    const raw = await response.data.text();
    let message = "No data available";
    try {
      const parsed = JSON.parse(raw);
      message = parsed?.message || parsed?.error || message;
    } catch {
      message = raw || message;
    }
    throw new Error(message);
  }

  const filename = fileNameFromDisposition(
    response?.headers?.["content-disposition"],
    fallbackName
  );

  const url = window.URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);

  return { success: true, filename };
}
