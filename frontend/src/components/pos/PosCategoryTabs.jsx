export default function PosCategoryTabs({
  categories,
  activeCategoryId,
  onSelect,
  categoryCounts = {},
}) {
  const tabs = [
    { id: "all", name: "All", count: categoryCounts.all ?? 0 },
    ...(Array.isArray(categories) ? categories : []).map((category) => ({
      id: Number(category?.id),
      name: category?.name || "Category",
      count: categoryCounts[Number(category?.id)] ?? 0,
    })),
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex gap-2 overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = activeCategoryId === tab.id;
          const isAll = tab.id === "all";
          const disabled = !isAll && tab.count === 0;

          return (
            <button
              key={String(tab.id)}
              type="button"
              onClick={() => onSelect(tab.id)}
              disabled={disabled}
              className={[
                "inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition",
                isActive
                  ? "bg-red-50 text-red-700 border border-red-200"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                disabled ? "opacity-40 cursor-not-allowed" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span className="truncate max-w-[180px]">{tab.name}</span>
              <span
                className={[
                  "inline-flex min-w-[22px] items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-bold",
                  isActive
                    ? "bg-red-100 text-red-700"
                    : "bg-slate-100 text-slate-600",
                ].join(" ")}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
