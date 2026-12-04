import { useState, useEffect, useCallback } from "react";
import { apiRequest, isAbortError } from "../api/apiClient";

/**
 * Reusable custom hook for GET requests.
 * Handles loading, error, data, manual refetch(), and AbortController cleanup.
 */
export function useFetch(endpoint, { token = null, enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled && endpoint));
  const [error, setError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  const refetch = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  useEffect(() => {
    if (!enabled || !endpoint) {
      return;
    }

    const controller = new AbortController();

    async function fetchData() {
      setLoading(true);
      setError("");

      try {
        const result = await apiRequest(endpoint, {
          method: "GET",
          token,
          signal: controller.signal,
        });
        setData(result);
      } catch (err) {
        if (isAbortError(err)) return;
        setError(err.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchData();

    // Cancel stale request if endpoint/token changes or component unmounts
    return () => controller.abort();
  }, [endpoint, token, enabled, reloadCount]);

  return { data, loading, error, refetch };
}
