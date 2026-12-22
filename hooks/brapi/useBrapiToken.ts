import { useCallback, useEffect, useState } from 'react';
import { clearBrapiToken, getBrapiToken, saveBrapiToken } from 'services/brapi/credentials';
import { fetchQuotes } from 'services/brapi/client';
import { queryClient } from 'services/queryClient';
import { queryKeysBrapi } from 'constants/queryKeysBrapi';

/** brapi token (SecureStore) with connection test before saving. */
export function useBrapiToken() {
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [token, setToken] = useState('');

  const reload = useCallback(async () => {
    const saved = await getBrapiToken();
    setConfigured(!!saved);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void getBrapiToken().then((saved) => {
      if (!active) return;
      setConfigured(!!saved);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  /** Tests the token with a quote and saves it if valid. Throws BrapiError on failure. */
  const saveAndTest = useCallback(async () => {
    const value = token.trim();
    await fetchQuotes(['PETR4'], { token: value });
    await saveBrapiToken(value);
    queryClient.removeQueries({ queryKey: queryKeysBrapi.all });
    setToken('');
    await reload();
  }, [token, reload]);

  const remove = useCallback(async () => {
    await clearBrapiToken();
    queryClient.removeQueries({ queryKey: queryKeysBrapi.all });
    await reload();
  }, [reload]);

  return { loading, configured, token, setToken, saveAndTest, remove };
}
