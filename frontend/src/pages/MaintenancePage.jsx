import { Link } from "react-router-dom";
import { usePlatformBranding } from "../hooks/usePlatformBranding";
import { normalizeMaintenancePayload } from "../utils/maintenance";

function resolveAccessHint(context) {
  if (context === "owner") {
    return "Owner dashboard access is temporarily paused while maintenance is active.";
  }

  if (context === "driver") {
    return "Driver tools are temporarily paused while maintenance is active.";
  }

  if (context === "customer") {
    return "Customer account access is temporarily paused while maintenance is active.";
  }

  return "";
}

export default function MaintenancePage({
  maintenance = null,
  context = "public",
}) {
  const {
    branding,
    platformName,
    platformLogo,
    showBrandLogo,
    showBrandText,
    primaryColor,
    secondaryColor,
  } = usePlatformBranding();

  const payload = normalizeMaintenancePayload(maintenance || branding) || {};
  const title = payload.title || "Scheduled maintenance in progress";
  const message =
    payload.message ||
    "We are temporarily unavailable while platform maintenance is in progress. Please try again shortly.";
  const supportText =
    payload.support_text ||
    [branding.support_email, branding.support_phone].filter(Boolean).join(" · ");
  const accessHint = resolveAccessHint(context);

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center justify-center">
        <div className="w-full overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_32px_100px_rgba(15,23,42,0.12)]">
          <div
            className="px-6 py-8 text-white sm:px-8 sm:py-10"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
            }}
          >
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                {showBrandLogo ? (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-white/95 shadow-lg">
                    <img
                      src={platformLogo}
                      alt={`${platformName} logo`}
                      className="h-full w-full object-contain p-2"
                    />
                  </div>
                ) : null}

                <div className="min-w-0">
                  <p className="text-xs font-black uppercase tracking-[0.28em] text-white/70">
                    {platformName}
                  </p>
                  {showBrandText ? (
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                      {title}
                    </h1>
                  ) : (
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                      {title}
                    </h1>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold text-white/85 backdrop-blur">
                Maintenance mode is active
              </div>
            </div>
          </div>

          <div className="grid gap-8 px-6 py-8 sm:px-8 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-5">
              <div>
                <p className="text-sm font-semibold leading-7 text-slate-600">
                  {message}
                </p>
                {accessHint ? (
                  <p className="mt-3 text-sm font-semibold text-slate-500">
                    {accessHint}
                  </p>
                ) : null}
              </div>

              {supportText ? (
                <div className="rounded-3xl border border-slate-200 bg-slate-50 px-5 py-5">
                  <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">
                    Support
                  </p>
                  <p className="mt-2 text-sm font-semibold leading-7 text-slate-700">
                    {supportText}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="space-y-4 rounded-3xl border border-slate-200 bg-slate-50 p-5">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">
                  What remains available
                </p>
                <div className="mt-3 space-y-3 text-sm font-semibold text-slate-700">
                  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                    Platform admins can still access admin controls.
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                    Public menus, checkout, and tracking stay paused until maintenance is turned off.
                  </div>
                  {context !== "public" ? (
                    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                      If you are a platform admin, you can still sign in from the admin login.
                    </div>
                  ) : null}
                </div>
              </div>

              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-2xl bg-slate-950 px-5 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:opacity-90"
              >
                Go to login
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
