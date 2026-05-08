import { getStoredRestaurant } from "../../utils/authStorage";
import { getOwnerDashboardCopy } from "../../utils/ownerDashboardCopy";
import { hasFeature } from "../../utils/planAccess";
import LockedFeaturePage from "../../components/LockedFeaturePage";
import OwnerStoriesManager from "../../components/dashboard/OwnerStoriesManager";

export default function StoriesPage() {
  const restaurant = getStoredRestaurant() || {};
  const businessCopy = getOwnerDashboardCopy(restaurant);
  const canStories = hasFeature(restaurant, "stories");

  if (!canStories) {
    return (
      <LockedFeaturePage
        title="Stories are not included in your plan"
        featureName="Stories"
        description="Post short promotional images that appear to customers for 24 hours. Upgrade your plan to enable stories, or ask your platform admin to include them in your custom plan."
        ctaLabel="Upgrade plan"
        upgradeTo="/dashboard/subscription"
        adminNote="Your platform admin can also enable stories for your business on the plan they assign to you."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
          Marketing
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Stories
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
          {businessCopy.storiesBlurb}
        </p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <OwnerStoriesManager />
      </div>
    </div>
  );
}
