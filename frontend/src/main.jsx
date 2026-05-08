import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { CartProvider } from "./context/CartContext";
import { DeliveryLocationProvider } from "./context/DeliveryLocationContext";

if (import.meta.env.PROD && typeof window !== "undefined" && window.console) {
  const silent = () => {};
  window.console.log = silent;
  window.console.info = silent;
  window.console.debug = silent;
  window.console.warn = silent;
  window.console.error = silent;
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
  });
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <CartProvider>
      <DeliveryLocationProvider>
        <App />
      </DeliveryLocationProvider>
    </CartProvider>
  </React.StrictMode>
);
