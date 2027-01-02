import { useCallback, useEffect, useState } from "react";

export function useRefresh(loader, delay = 10000, autoRefresh = true) {
  const [value, setValue] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const refresh = useCallback(async () => {
    try { setValue(await loader()); setLoaded(true); setError(""); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [loader]);
  useEffect(() => {
    refresh();
    if (!autoRefresh) return;
    const timer = setInterval(refresh, delay);
    return () => clearInterval(timer);
  }, [refresh, delay, autoRefresh]);
  return { value, error, loading, loaded, refresh, setValue };
}
