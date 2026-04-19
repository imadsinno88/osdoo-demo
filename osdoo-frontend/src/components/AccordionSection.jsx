import { useState } from "react";

export default function AccordionSection({
  title,
  description = "",
  defaultOpen = false,
  children,
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-start justify-between gap-4 px-5 py-5 text-left sm:px-6"
      >
        <span>
          <span className="block text-xl font-black text-slate-900">
            {title}
          </span>
          {description ? (
            <span className="mt-1 block text-sm leading-6 text-slate-500">
              {description}
            </span>
          ) : null}
        </span>
        <span className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-lg font-black text-slate-600">
          {open ? "−" : "+"}
        </span>
      </button>

      {open ? (
        <div className="border-t border-slate-100 px-5 py-5 sm:px-6">
          {children}
        </div>
      ) : null}
    </section>
  );
}
