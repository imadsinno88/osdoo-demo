/**
 * User-facing error strings for async page loads. Keeps network/offline
 * messaging consistent without changing API contracts.
 */
export function getLoadErrorMessage(err, fallback = "Unable to load data.") {
  if (typeof navigator !== "undefined" && navigator && navigator.onLine === false) {
    return "You appear to be offline. Check your connection and try again.";
  }

  const fromBody =
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    (typeof err?.response?.data === "string" ? err.response.data : null) ||
    err?.message;

  if (fromBody && String(fromBody).trim()) {
    return String(fromBody).trim();
  }

  const code = err?.code;
  if (code === "ERR_NETWORK" || code === "ECONNABORTED") {
    return "Network error. Check your connection and try again.";
  }
  if (err?.message === "Network Error") {
    return "Network error. Check your connection and try again.";
  }

  return fallback;
}
