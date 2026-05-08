import { useEffect, useMemo } from "react";
import ProductCard from "./ProductCard";

function normalizeText(value) {
  return String(value || "").toLowerCase().trim();
}

export default function ProductCatalog({
  items = [],
  categories = [],
  brands = [],
  loading = false,
  error = "",
  search = "",
  onSearchChange,
  selectedCategory = "all",
  onCategoryChange,
  selectedBrand = "all",
  onBrandChange,
  quickTab = "all",
  onQuickTabChange,
  onRetry,
  onAddItem,
  pendingItemId = null,
  currency = "USD",
  showBrandFilter = false,
}) {
  const safeItems = Array.isArray(items) ? items : [];
  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeBrands = Array.isArray(brands) ? brands : [];

  const brandOptions = useMemo(() => {
    return safeBrands
      .filter((brand) => brand?.id && brand?.is_active !== false)
      .map((brand) => ({
        id: String(brand.id),
        name: String(brand.name || "").trim(),
      }))
      .filter((brand) => brand.name !== "")
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [safeBrands]);
  const hasBrands = showBrandFilter && brandOptions.length > 0;

  useEffect(() => {
    if ((!showBrandFilter || !hasBrands) && selectedBrand !== "all") {
      onBrandChange("all");
      return;
    }
    if (
      hasBrands &&
      selectedBrand !== "all" &&
      !brandOptions.some((brand) => brand.id === String(selectedBrand))
    ) {
      onBrandChange("all");
    }
  }, [hasBrands, selectedBrand, brandOptions, onBrandChange, showBrandFilter]);

  const quickTabs = useMemo(() => {
    const tabs = [{ id: "all", name: "All" }];
    safeCategories.forEach((category) => {
      if (!category?.id) return;
      tabs.push({
        id: String(category.id),
        name: category?.name || "Category",
      });
    });
    return tabs;
  }, [safeCategories]);

  const filteredItems = useMemo(() => {
    const q = normalizeText(search);
    return safeItems.filter((item) => {
      const inSearch =
        q === "" ||
        normalizeText(item?.name).includes(q) ||
        normalizeText(item?.description).includes(q);
      if (!inSearch) return false;

      const itemCategory = String(item?.category_id || "");
      const inCategory =
        selectedCategory === "all" || itemCategory === String(selectedCategory);
      if (!inCategory) return false;

      const inBrand =
        selectedBrand === "all" || String(item?.brand_id || "") === String(selectedBrand);
      if (!inBrand) return false;

      const inQuickTab = quickTab === "all" || itemCategory === String(quickTab);
      return inQuickTab;
    });
  }, [safeItems, search, selectedCategory, selectedBrand, quickTab]);

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 p-3 backdrop-blur">
        <div className={`grid gap-2 ${showBrandFilter ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search products..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:bg-white focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
          />

          <select
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:bg-white focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
          >
            <option value="all">All categories</option>
            {safeCategories.map((category) => (
              <option key={category.id} value={String(category.id)}>
                {category?.name || "Category"}
              </option>
            ))}
          </select>

          {hasBrands ? (
            <select
              value={selectedBrand}
              onChange={(e) => onBrandChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:bg-white focus:ring-2 focus:ring-[color:var(--color-primary)]/15"
            >
              <option value="all">All brands</option>
              {brandOptions.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        {showBrandFilter && !hasBrands ? (
          <p className="mt-2 text-xs font-medium text-slate-500">
            No brands created yet.
          </p>
        ) : null}

        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {quickTabs.map((tab) => {
            const selected = String(quickTab) === String(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onQuickTabChange(String(tab.id))}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? "border border-red-100 bg-red-50 text-[var(--color-primary)]"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {tab.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {loading ? (
          <div className="flex h-40 items-center justify-center text-sm font-semibold text-slate-500">
            Loading catalog...
          </div>
        ) : null}

        {!loading && error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <p>{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 inline-flex rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700"
            >
              Retry
            </button>
          </div>
        ) : null}

        {!loading && !error && filteredItems.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
            No matching products.
          </div>
        ) : null}

        {!loading && !error && filteredItems.length > 0 ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-5">
            {filteredItems.map((item) => (
              <ProductCard
                key={item.id}
                item={item}
                currency={currency}
                onAdd={onAddItem}
                pending={pendingItemId === Number(item.id)}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

