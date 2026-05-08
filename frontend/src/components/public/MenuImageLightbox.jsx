import { useEffect } from "react";

export default function MenuImageLightbox({ isOpen, image, alt, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !image) return null;

  return (
    <div
      className="fixed inset-0 z-[170] bg-slate-950/88 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
        className="absolute right-4 top-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-2xl font-black leading-none text-white backdrop-blur-md transition hover:bg-white/15"
        aria-label="Close image preview"
      >
        ×
      </button>

      <div className="flex h-full w-full items-center justify-center">
        <img
          src={image}
          alt={alt || "Menu item image"}
          className="max-h-[92vh] w-auto max-w-[96vw] rounded-2xl object-contain shadow-[0_30px_90px_rgba(15,23,42,0.45)] transition duration-200 ease-out"
          onClick={(event) => event.stopPropagation()}
        />
      </div>
    </div>
  );
}
