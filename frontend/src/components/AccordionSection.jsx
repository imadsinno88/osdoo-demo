import { useState } from "react";

export default function AccordionSection({
  title,
  description = "",
  defaultOpen = false,
  children,
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[var(--osdoo-shadow-sm)]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-start justify-between gap-3 p-3.5 text-left sm:px-4 sm:py-3.5"
      >
        <span>
          <span className="block text-base font-extrabold text-slate-900">
            {title}
          </span>
          {description ? (
            <span className="mt-0.5 block text-xs leading-snug text-slate-500">
              {description}
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-base font-bold text-slate-600">
          {open ? "−" : "+"}
        </span>
      </button>

      {open ? (
        <div className="flex flex-col gap-2.5 border-t border-slate-100 p-3.5 sm:px-4 sm:py-3">
          {children}
        </div>
      ) : null}
    </section>
  );
}
