import { useCallback, useRef, useState } from "react";
import { getLoadErrorMessage } from "../utils/loadErrors";

/**
 * Distinguishes first load / retry from post-success refreshes.
 * - First (non-silent) failure: `error` is set, `ready` stays false.
 * - After a successful load, non-silent failures set `refreshError` only
 *   so existing data can stay visible.
 *
 * @param {{ initialSuccess?: boolean }} [options] — When true, the page
 *  starts as "ready" (e.g. router state hydration). Use with the first
 *  `run(..., { silent: true })` if the first network fetch is a background
 *  refresh, not a blocking first load.
 */
export function usePageInitialFetch(options = {}) {
  const { initialSuccess = false } = options;
  const [ready, setReady] = useState(!!initialSuccess);
  const [loading, setLoading] = useState(!initialSuccess);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const successRef = useRef(!!initialSuccess);

  const run = useCallback(
    async (fn, { silent = false, fallbackMessage = "Unable to load data." } = {}) => {
      try {
        if (silent) {
          setRefreshing(true);
          setRefreshError("");
        } else {
          setLoading(true);
          setError("");
        }
        const result = await fn();
        if (!silent) {
          successRef.current = true;
          setReady(true);
          setError("");
        }
        setLoading(false);
        setRefreshing(false);
        return { ok: true, data: result };
      } catch (err) {
        const msg = getLoadErrorMessage(err, fallbackMessage);
        setLoading(false);
        setRefreshing(false);
        if (silent) {
          setRefreshError(msg);
          return { ok: false, error: err };
        }
        if (!successRef.current) {
          setError(msg);
        } else {
          setRefreshError(msg);
        }
        return { ok: false, error: err };
      }
    },
    []
  );

  return {
    ready,
    loading,
    error,
    refreshing,
    refreshError,
    run,
  };
}
