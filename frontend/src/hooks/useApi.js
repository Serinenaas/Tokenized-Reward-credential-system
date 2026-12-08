import { useCallback, useEffect, useRef, useState } from "react";
import api from "../services/api";

/** GET a resource with loading / error state and a reload function. */
export function useApi(url, { skip = false, deps = [] } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(!skip);
  const [error, setError] = useState(null);
  const alive = useRef(true);

  const load = useCallback(async ({ silent } = {}) => {
    if (!url) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const d = await api.get(url);
      if (alive.current) setData(d);
    } catch (e) {
      if (alive.current) setError(e);
    } finally {
      if (alive.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);

  useEffect(() => {
    alive.current = true;
    if (!skip) load();
    return () => {
      alive.current = false;
    };
  }, [load, skip]);

  return { data, setData, loading, error, reload: load };
}

/** Debounce a fast-changing value (search boxes). */
export function useDebounced(value, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}
