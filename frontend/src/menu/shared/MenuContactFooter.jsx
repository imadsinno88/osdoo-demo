function ContactIcon({ name }) {
  const props = {
    className: "h-3.5 w-3.5",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };
  const paths = {
    phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.19 12.9 19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92Z" />,
    whatsapp: <><path d="M20.52 11.62a8.5 8.5 0 0 1-12.65 7.42L3 20l.98-4.75A8.5 8.5 0 1 1 20.52 11.62Z" /><path d="M9.2 8.9c.17 3.02 2.5 5.36 5.9 6.1l1.15-1.15c.29-.29.33-.75.09-1.08l-.75-1.03a.83.83 0 0 0-1.02-.28l-.95.43a4.96 4.96 0 0 1-1.99-1.99l.43-.95a.83.83 0 0 0-.28-1.02l-1.03-.75a.83.83 0 0 0-1.08.09L8.52 8.42c-.16.16-.25.36-.24.58Z" /></>,
    email: <><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" /><path d="m22 6-10 7L2 6" /></>,
    address: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
    hours: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    instagram: <><rect width="18" height="18" x="3" y="3" rx="5" /><circle cx="12" cy="12" r="3.2" /><path d="M17.5 6.5h.01" /></>,
    facebook: <path d="M15 8h-2a2 2 0 0 0-2 2v2H9v3h2v6h3v-6h2.2l.8-3H14v-2a.7.7 0 0 1 .7-.7H17V6h-2Z" />,
    tiktok: <><path d="M14 3v10.5a4.5 4.5 0 1 1-4.5-4.5" /><path d="M14 3c.7 3.2 2.6 5.1 6 5.5" /></>,
    website: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18" /><path d="M12 3a14 14 0 0 0 0 18" /></>,
  };
  return <svg {...props}>{paths[name] || paths.website}</svg>;
}

export default function MenuContactFooter({ restaurantName, contactCards = [], socialLinks = [], theme }) {
  if (!contactCards.length && !socialLinks.length) return null;

  const isDark = theme?.footerMode === "dark_panel";
  const footerStyle = {
    ...theme?.footer?.style,
    backgroundColor: isDark ? "rgba(15,23,42,0.72)" : (theme?.palette?.elevated || "#ffffff"),
    borderColor: theme?.palette?.border,
  };

  const iconBg = isDark
    ? { backgroundColor: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.10)", color: "#ffffff" }
    : { backgroundColor: `${theme?.primaryColor || "#0ea5e9"}12`, borderColor: `${theme?.primaryColor || "#0ea5e9"}20`, color: theme?.primaryColor || "#0ea5e9" };

  const chipStyle = theme?.footer?.chipStyle || {};

  return (
    <footer
      className={`mt-6 overflow-hidden border p-3.5 sm:p-4 shadow-[0_14px_36px_rgba(15,23,42,0.07)] backdrop-blur-xl ${theme?.card?.className || "rounded-2xl"}`}
      style={footerStyle}
    >
      <div className="space-y-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em]" style={theme?.footer?.mutedStyle}>
            Guest Support
          </p>
          <h2 className="mt-1 text-base font-black tracking-tight" style={theme?.footer?.textStyle}>
            Contact & Hours
          </h2>
          <p className="mt-0.5 text-xs leading-5" style={theme?.footer?.mutedStyle}>
            Official channels for {restaurantName}.
          </p>
        </div>

        {contactCards.length > 0 && (
          <div className="grid grid-cols-1 gap-2">
            {contactCards.map((card) => {
              const inner = (
                <>
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                    style={iconBg}
                  >
                    <ContactIcon name={card.icon} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black" style={theme?.footer?.textStyle}>{card.title}</p>
                    <p className="mt-0.5 truncate text-xs font-semibold" style={theme?.footer?.mutedStyle}>{card.text}</p>
                  </div>
                </>
              );
              const cls = "flex min-w-0 items-center gap-2.5 rounded-xl border p-2 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-95";
              return card.href ? (
                <a
                  key={card.key}
                  href={card.href}
                  target={["whatsapp", "address"].includes(card.key) ? "_blank" : undefined}
                  rel={["whatsapp", "address"].includes(card.key) ? "noreferrer" : undefined}
                  className={cls}
                  style={chipStyle}
                >
                  {inner}
                </a>
              ) : (
                <div key={card.key} className={cls} style={chipStyle}>{inner}</div>
              );
            })}
          </div>
        )}

        {socialLinks.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t pt-2.5" style={{ borderColor: theme?.palette?.border }}>
            {socialLinks.map((link) => (
              <a
                key={link.key}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-all duration-150 hover:-translate-y-0.5 active:scale-95"
                style={chipStyle}
              >
                <ContactIcon name={link.icon} />
                {link.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </footer>
  );
}
