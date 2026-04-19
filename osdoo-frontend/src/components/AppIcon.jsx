const icons = {
  check: (
    <>
      <path d="m5 12 4 4L19 6" />
    </>
  ),
  menu: (
    <>
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2Z" />
      <path d="M9 7h6" />
      <path d="M9 11h6" />
      <path d="M9 15h4" />
    </>
  ),
  chart: (
    <>
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <path d="M8 15v-4" />
      <path d="M12 15V8" />
      <path d="M16 15v-6" />
    </>
  ),
  store: (
    <>
      <path d="M4 10h16l-1.2-6H5.2L4 10Z" />
      <path d="M5 10v10h14V10" />
      <path d="M9 20v-6h6v6" />
    </>
  ),
  facebook: (
    <>
      <path d="M15 8h-2a2 2 0 0 0-2 2v2H9v3h2v6h3v-6h2.2l.8-3H14v-2a.7.7 0 0 1 .7-.7H17V6h-2Z" />
    </>
  ),
  instagram: (
    <>
      <rect width="18" height="18" x="3" y="3" rx="5" />
      <circle cx="12" cy="12" r="3.2" />
      <path d="M17.5 6.5h.01" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M20.5 11.8a8.5 8.5 0 0 1-12.6 7.4L3 20l.9-4.8A8.5 8.5 0 1 1 20.5 11.8Z" />
      <path d="M9.2 8.9c.2 3 2.5 5.3 5.8 6l1.1-1.1c.3-.3.3-.7.1-1l-.7-1a.8.8 0 0 0-1-.3l-.9.4a5 5 0 0 1-2-2l.4-.9a.8.8 0 0 0-.3-1l-1-.7a.8.8 0 0 0-1 .1L8.6 8.4c-.2.2-.2.4-.2.5Z" />
    </>
  ),
  x: (
    <>
      <path d="m4 4 16 16" />
      <path d="M20 4 4 20" />
    </>
  ),
  linkedin: (
    <>
      <path d="M8 11v7" />
      <path d="M8 8v.01" />
      <path d="M12 18v-7" />
      <path d="M12 14a3 3 0 0 1 6 0v4" />
      <rect width="18" height="18" x="3" y="3" rx="3" />
    </>
  ),
  tiktok: (
    <>
      <path d="M14 3v10.5a4.5 4.5 0 1 1-4.5-4.5" />
      <path d="M14 3c.7 3.2 2.6 5.1 6 5.5" />
    </>
  ),
  website: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a14 14 0 0 1 0 18" />
      <path d="M12 3a14 14 0 0 0 0 18" />
    </>
  ),
};

export default function AppIcon({ name, className = "h-5 w-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name] || icons.website}
    </svg>
  );
}
