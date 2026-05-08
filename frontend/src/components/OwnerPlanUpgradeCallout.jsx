import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCurrentSubscription } from "../services/subscriptionService";

const DEFAULT_COPY =
  "This feature is not included in your current plan. Choose a plan that includes it to continue.";

export default function OwnerPlanUpgradeCallout({
  message = "",
  className = "",
}) {
  const [planName, setPlanName] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getCurrentSubscription();
        const name = data?.subscription?.plan?.name;
        if (!cancelled && name && String(name).trim()) {
          setPlanName(String(name).trim());
        }
      } catch {
        /* ignore: optional label only */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const body = String(message || "").trim() || DEFAULT_COPY;

  return (
    <div
      className={`rounded-2xl border border-violet-200 bg-violet-50/90 p-5 shadow-sm sm:p-6 ${className}`.trim()}
      role="status"
    >
      <h3 className="text-lg font-bold text-slate-900">Upgrade required</h3>
      {planName ? (
        <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Current plan: {planName}
        </p>
      ) : null}
      <p className="mt-3 text-sm leading-relaxed text-slate-700">{body}</p>
      <div className="mt-4">
        <Link
          to="/dashboard/subscription"
          className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-90"
        >
          View plans
        </Link>
      </div>
    </div>
  );
}
