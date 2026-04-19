import api from "./api";

export async function getDashboardSummary() {
  try {
    const response = await api.get("/dashboard/summary");

    console.log("SUMMARY RESPONSE:", response.data);

    // يدعم الحالتين:
    return response.data.data || response.data;
  } catch (error) {
    console.error("Dashboard summary error:", error);
    throw error;
  }
}