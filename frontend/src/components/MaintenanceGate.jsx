import { useEffect, useState } from "react";
import MaintenancePage from "../pages/MaintenancePage";
import {
  DEFAULT_PLATFORM_BRANDING,
  getPublicPlatformSettings,
} from "../services/platformSettingsService";

function shouldBlock(mode, settings) {
  if (!settings?.maintenance_enabled) {
    return false;
  }

  if (mode === "owner") {
    return settings?.maintenance_allow_owner_access !== true;
  }

  if (mode === "driver") {
    return true;
  }

  return true;
}

export default function MaintenanceGate({
  mode = "public",
  children,
}) {
  const [state, setState] = useState({
    loading: true,
    settings: DEFAULT_PLATFORM_BRANDING,
  });

  useEffect(() => {
    let mounted = true;

    getPublicPlatformSettings({ force: true })
      .then((settings) => {
        if (!mounted) {
          return;
        }

        setState({
          loading: false,
          settings,
        });
      })
      .catch(() => {
        if (!mounted) {
          return;
        }

        setState({
          loading: false,
          settings: DEFAULT_PLATFORM_BRANDING,
        });
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (state.loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
        <div className="mx-auto max-w-5xl animate-pulse space-y-4">
          <div className="h-40 rounded-[32px] bg-white" />
          <div className="h-72 rounded-[32px] bg-white" />
        </div>
      </div>
    );
  }

  if (shouldBlock(mode, state.settings)) {
    return <MaintenancePage maintenance={state.settings} context={mode} />;
  }

  return children;
}
