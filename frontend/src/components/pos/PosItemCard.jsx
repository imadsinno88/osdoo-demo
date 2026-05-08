import { usePosSettings } from "../../context/PosSettingsContext";
import {
  formatMoney,
  getPrimaryCurrencyCode,
  getSecondaryDisplay,
} from "../../utils/currency";
import { resolveStorageAssetUrl } from "../../utils/mediaUrl";

function resolveItemImage(item) {
  const image = item?.image || item?.photo || item?.thumbnail || null;

  if (!image) return null;

  return resolveStorageAssetUrl(image);
}

export default function PosItemCard({ item, onAdd }) {
  const image = resolveItemImage(item);
  const price = Number(item?.price || 0);
  const settings = usePosSettings();
  const primaryCode = getPrimaryCurrencyCode(settings);
  const secondaryLabel = getSecondaryDisplay(price, settings);

  return (
    <button
      type="button"
      onClick={() => onAdd?.(item)}
      className="group flex h-full w-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-left shadow-[0_6px_20px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-[0_14px_32px_rgba(15,118,110,0.12)] focus:outline-none focus:ring-2 focus:ring-red-400"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {image ? (
          <img
            src={image}
            alt={item?.name || "Item"}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
              {(item?.name || "Item").slice(0, 2).toUpperCase()}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <p className="line-clamp-2 text-sm font-bold text-slate-900">
          {item?.name || "Item"}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-extrabold text-slate-900">
              {formatMoney(price, primaryCode)}
            </span>
            {secondaryLabel ? (
              <span className="mt-0.5 truncate text-[11px] font-semibold tabular-nums text-slate-500">
                {secondaryLabel}
              </span>
            ) : null}
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-red-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.15em] text-red-700 transition group-hover:bg-red-600 group-hover:text-white">
            Add
          </span>
        </div>
      </div>
    </button>
  );
}
