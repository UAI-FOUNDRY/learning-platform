import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';

let cache = null;

/** Public platform settings (name, tagline, support email). Cached for the session. */
export function usePublicSettings() {
  const [settings, setSettings] = useState(cache || {});
  useEffect(() => {
    if (cache) return;
    apiClient('/settings/public')
      .then((data) => {
        cache = data || {};
        setSettings(cache);
      })
      .catch(() => {});
  }, []);
  return settings;
}
