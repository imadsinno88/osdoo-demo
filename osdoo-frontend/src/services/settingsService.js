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
    menu_primary_color: data.menu_primary_color || "#14B8A6",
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

  const response = await api.post("/settings", payload);
  return response.data?.data || response.data || {};
}

export async function updateSettings(data) {
  return saveSettings(data);
}
