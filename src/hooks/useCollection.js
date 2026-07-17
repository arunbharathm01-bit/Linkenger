import { useEffect, useState } from 'react';

export function useRealtimeSubscription(subscribe, deps = []) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  // The caller owns subscription identity and passes the exact realtime dependencies.
  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribe((next) => {
      setData(next);
      setLoading(false);
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading };
}
