import { useState } from "react";
import { uploadImage } from "../services/uploadService";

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
      onChange(url);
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
      <label className="mb-2 block text-sm font-bold text-slate-800">
        {label}
      </label>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[180px_1fr]">
        <div className="flex h-36 items-center justify-center overflow-hidden rounded-[20px] border border-slate-200 bg-slate-50">
          {value ? (
            <img
              src={value}
              alt={label}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="px-4 text-center text-sm font-bold text-slate-400">
              No image
            </span>
          )}
        </div>

        <div className="space-y-3">
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            disabled={uploading}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100 disabled:cursor-not-allowed disabled:opacity-60"
          />

          <p className="text-xs leading-5 text-slate-500">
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

          {error ? <p className="text-sm text-red-600">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}
