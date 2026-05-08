import api from "./api";

export async function getSettings() {
  const response = await api.get("/settings");
  return response.data || {};
}

export async function saveSettings(data) {
  const payload = {
    name: data.name || "",
    email: data.email || "",
    phone: data.phone || "",
    whatsapp: data.whatsapp || "",
    address: data.address || "",

    brand_name: data.brand_name || "",
    description: data.description || "",
    primary_color: data.primary_color || "#0ea5e9",
    secondary_color: data.secondary_color || "#0f172a",
    logo_url: data.logo_url || "",
    cover_image: data.cover_image || "",
    menu_template: data.menu_template || "modern",
    menu_primary_color: data.menu_primary_color || "#0ea5e9",
    menu_accent_color: data.menu_accent_color || "#F97316",
    menu_style: data.menu_style || "light",
    instagram: data.instagram || "",
    facebook: data.facebook || "",
    tiktok: data.tiktok || "",
    website: data.website || "",
    google_maps_link: data.google_maps_link || "",

    accepts_orders: Boolean(data.accepts_orders),
    enable_table_order: Boolean(data.enable_table_order),
    enable_pickup: Boolean(data.enable_pickup),
    enable_delivery: Boolean(data.enable_delivery),

    opening_time: data.opening_time || "08:00",
    closing_time: data.closing_time || "23:00",
    use_schedule: Boolean(data.use_schedule),

    min_order: Number(data.min_order ?? 0),
    delivery_fee: Number(data.delivery_fee ?? 0),
    delivery_time: Number(data.delivery_time ?? 30),

    cash: Boolean(data.cash),
    whish_money: Boolean(data.whish_money),
    monty_pay: Boolean(data.monty_pay),
    card_ready: Boolean(data.card_ready),
  };

  // Currency System — Phase C1 (Foundation).
  // Only include currency keys when the caller explicitly provided them
  // so the legacy SettingsPage (which never sets these) keeps behaving
  // exactly as before. The backend preserves existing values for any
  // missing currency key.
  if (data.base_currency !== undefined) {
    payload.base_currency = data.base_currency;
  }
  if (data.secondary_currency !== undefined) {
    payload.secondary_currency = data.secondary_currency;
  }
  if (data.show_secondary_currency !== undefined) {
    payload.show_secondary_currency = Boolean(data.show_secondary_currency);
  }
  if (data.exchange_rate !== undefined) {
    payload.exchange_rate = data.exchange_rate;
  }

  // POS Settings — receipt & print preferences.
  // Same pass-through pattern as currency: only include a key when the
  // caller explicitly provided it, so legacy callers (Restaurant page,
  // Currency page, etc.) keep working exactly as before. The backend
  // preserves existing values for any missing POS key.
  if (data.receipt_width !== undefined) {
    payload.receipt_width = String(data.receipt_width);
  }
  if (data.show_receipt_logo !== undefined) {
    payload.show_receipt_logo = Boolean(data.show_receipt_logo);
  }
  if (data.auto_print_receipt !== undefined) {
    payload.auto_print_receipt = Boolean(data.auto_print_receipt);
  }

  // Business Mode — same pass-through pattern. Only include the key
  // when the caller explicitly provided it so legacy callers that
  // never set it keep working exactly as before. The backend
  // preserves the existing restaurant-level value when the key is
  // missing.
  if (data.business_mode !== undefined) {
    payload.business_mode = String(data.business_mode);
  }

  // Store sub-type (when business_mode is store) — only include when the
  // caller explicitly set these keys so other saves do not clear values.
  if (data.store_type !== undefined) {
    const st = data.store_type;
    payload.store_type =
      st === null || st === "" ? null : String(st).trim().toLowerCase();
  }
  if (data.store_type_custom !== undefined) {
    const c = data.store_type_custom;
    if (c === null || c === "") {
      payload.store_type_custom = null;
    } else {
      payload.store_type_custom = String(c).trim();
    }
  }

  // Distance-based delivery pricing (additive; omit when caller has no
  // such keys so other saves never overwrite these values).
  if (data.delivery_price_per_km !== undefined) {
    payload.delivery_price_per_km =
      data.delivery_price_per_km != null && data.delivery_price_per_km !== ""
        ? Number(data.delivery_price_per_km)
        : null;
  }
  if (data.minimum_delivery_fee !== undefined) {
    payload.minimum_delivery_fee = Number(data.minimum_delivery_fee ?? 0);
  }
  if (data.max_delivery_distance_km !== undefined) {
    payload.max_delivery_distance_km =
      data.max_delivery_distance_km != null && data.max_delivery_distance_km !== ""
        ? Number(data.max_delivery_distance_km)
        : null;
  }
  if (data.enable_vat !== undefined) {
    payload.enable_vat = Boolean(data.enable_vat);
  }
  if (data.vat_percentage !== undefined) {
    payload.vat_percentage = Number(data.vat_percentage ?? 0);
  }
  if (data.vat_label !== undefined) {
    payload.vat_label = String(data.vat_label || "").trim() || "VAT";
  }
  if (data.vat_included_in_prices !== undefined) {
    payload.vat_included_in_prices = Boolean(data.vat_included_in_prices);
  }

  // Store coordinates for delivery distance (additive; omit when absent).
  if (data.store_lat !== undefined) {
    const v = data.store_lat;
    payload.store_lat =
      v != null && String(v).trim() !== "" && Number.isFinite(Number(v))
        ? Number(v)
        : null;
  }
  if (data.store_lng !== undefined) {
    const v = data.store_lng;
    payload.store_lng =
      v != null && String(v).trim() !== "" && Number.isFinite(Number(v))
        ? Number(v)
        : null;
  }

  // Delivery map picker settings (browser key + toggle). Additive and
  // optional so older callers remain unchanged.
  if (data.enable_map_picker !== undefined) {
    payload.enable_map_picker = Boolean(data.enable_map_picker);
  }
  if (data.google_maps_api_key !== undefined) {
    payload.google_maps_api_key = String(data.google_maps_api_key || "").trim();
  }

  // Delivery zones (circular). Only include when the caller set the key
  // so other saves do not clear zones. Backend normalizes/validates.
  if (data.delivery_zones !== undefined) {
    const list = Array.isArray(data.delivery_zones) ? data.delivery_zones : [];
    payload.delivery_zones = list.map((z) => ({
      label: z?.label != null ? String(z.label) : "",
      center_lat: z?.center_lat,
      center_lng: z?.center_lng,
      radius_km: z?.radius_km,
    }));
  }

  if (data.delivery_assign_mode !== undefined) {
    if (String(data.delivery_assign_mode) === "auto") {
      payload.auto_assign_delivery_orders = true;
      payload.manual_assign_delivery_orders = false;
    } else {
      payload.auto_assign_delivery_orders = false;
      payload.manual_assign_delivery_orders = true;
    }
  }

  if (data.driver_earning_mode !== undefined) {
    payload.driver_earning_mode =
      String(data.driver_earning_mode) === "percentage"
        ? "percentage"
        : "fixed";
  }
  if (data.driver_fixed_earning !== undefined) {
    payload.driver_fixed_earning = Number(data.driver_fixed_earning ?? 0);
  }
  if (data.driver_earning_percentage !== undefined) {
    payload.driver_earning_percentage = Number(
      data.driver_earning_percentage ?? 0
    );
  }

  const response = await api.post("/settings", payload);
  const body = response.data || {};

  if (body.data) {
    return {
      ...body.data,
      restaurant: body.restaurant || null,
    };
  }

  return body;
}

export async function updateSettings(data) {
  return saveSettings(data);
}

