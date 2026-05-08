import { useState } from "react";
import { uploadImage } from "../services/uploadService";
import { normalizeMediaUrl } from "../utils/mediaUrl";

export default function ImageUploadField({
  label,
  value,
  onChange,
  folder = "uploads",
  helper = "Upload a JPG, PNG, WEBP, or GIF image.",
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFileChange(e) {
    const file = e.target.files?.[0] || null;
    if (!file) return;

    try {
      setUploading(true);
      setError("");
      const url = await uploadImage(file, folder);
      const resolved = normalizeMediaUrl(url) || url || "";
      onChange(resolved);
    } catch (err) {
      console.error("Image upload failed:", err);
      setError(
        err?.response?.data?.message || err?.message || "Image upload failed."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div>
      <label className="mb-1.5 block text-sm font-bold text-slate-800">
        {label}
      </label>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,140px)_1fr]">
        <div className="flex h-28 max-w-[140px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:h-32 sm:max-w-[160px]">
          {value ? (
            <img
              src={normalizeMediaUrl(value)}
              alt={label}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_top,#f8fafc,transparent_70%)] px-4 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="h-5 w-5"
                >
                  <rect
                    x="3.5"
                    y="5"
                    width="17"
                    height="14"
                    rx="2.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M7.5 15.5l3.1-3.1a1 1 0 0 1 1.4 0l1.6 1.6 2.4-2.4a1 1 0 0 1 1.4 0l1.5 1.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="9" cy="9" r="1.1" fill="currentColor" />
                </svg>
              </span>
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                Ready for image
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            disabled={uploading}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[var(--color-primary)] focus:bg-white focus:ring-2 focus:ring-[color:var(--color-primary)]/15 disabled:cursor-not-allowed disabled:opacity-60"
          />

          <p className="text-[11px] leading-snug text-slate-500">
            {uploading ? "Uploading image..." : helper}
          </p>

          {value ? (
            <button
              type="button"
              onClick={() => onChange("")}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              Remove Image
            </button>
          ) : null}

          {error ? <p className="text-sm text-[var(--color-primary)]">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}


