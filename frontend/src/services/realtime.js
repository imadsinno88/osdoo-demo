import Echo from "laravel-echo";
import Pusher from "pusher-js";
import api, { getResolvedApiBase } from "./api";

let echoInstance = null;

function getApiBaseUrl() {
  return api?.defaults?.baseURL || getResolvedApiBase();
}

function getBackendBaseUrl() {
  return getApiBaseUrl().replace(/\/api\/?$/, "");
}

/**
 * C-04: Auth for private/presence broadcast channels now rides on the
 * HttpOnly `auth_token` cookie. Axios is already configured with
 * `withCredentials: true`, so the cookie is sent automatically when the
 * Echo client hits `/broadcasting/auth`.
 */
function getAuthHeaders() {
  const token =
    localStorage.getItem("token") ||
    localStorage.getItem("auth_token") ||
    localStorage.getItem("access_token");

  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function getReverbKey() {
  return (
    import.meta.env.VITE_REVERB_APP_KEY ||
    import.meta.env.VITE_PUSHER_APP_KEY ||
    "local"
  );
}

function getReverbHost() {
  return (
    import.meta.env.VITE_REVERB_HOST ||
    import.meta.env.VITE_PUSHER_HOST ||
    "127.0.0.1"
  );
}

function getReverbPort() {
  const raw =
    import.meta.env.VITE_REVERB_PORT ||
    import.meta.env.VITE_PUSHER_PORT ||
    "8080";

  const parsed = Number(raw);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : 8080;
}

function getReverbScheme() {
  return (
    import.meta.env.VITE_REVERB_SCHEME ||
    import.meta.env.VITE_PUSHER_SCHEME ||
    "http"
  ).toLowerCase();
}

export function getEcho() {
  if (echoInstance) {
    return echoInstance;
  }

  const key = getReverbKey();
  const host = getReverbHost();
  const port = getReverbPort();
  const scheme = getReverbScheme();
  const useTLS = scheme === "https";
  const backendBaseUrl = getBackendBaseUrl();
  window.Pusher = Pusher;

  echoInstance = new Echo({
    broadcaster: "pusher",
    key,
    wsHost: host,
    wsPort: port,
    wssPort: port,
    wsPath: "",
    forceTLS: useTLS,
    disableStats: true,
    enabledTransports: useTLS ? ["wss"] : ["ws"],
    cluster: "",

    authEndpoint: `${backendBaseUrl}/broadcasting/auth`,
    auth: {
      headers: getAuthHeaders(),
      withCredentials: true,
    },

    channelAuthorization: {
      endpoint: `${backendBaseUrl}/broadcasting/auth`,
      transport: "ajax",
      headersProvider: () => getAuthHeaders(),
      withCredentials: true,
    },
  });

  window.Echo = echoInstance;

  const connection = echoInstance?.connector?.pusher?.connection;

  if (connection) {
    connection.bind("error", (error) => {
      console.error("❌ Reverb connection error:", error, {
        host,
        port,
        scheme,
        key,
        url: `${useTLS ? "wss" : "ws"}://${host}:${port}/app/${key}`,
        authEndpoint: `${backendBaseUrl}/broadcasting/auth`,
        underlyingError:
          error?.error || error?.data || error?.message || null,
      });
    });
  }

  return echoInstance;
}

export function disconnectEcho() {
  if (echoInstance && typeof echoInstance.disconnect === "function") {
    echoInstance.disconnect();
  }

  echoInstance = null;
  window.Echo = undefined;
}
