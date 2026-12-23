import { useQuery } from '@tanstack/react-query';
import { fetchBrapiQuotes } from 'services/brapi/api';
import { BrapiError } from 'services/brapi/types';
import { queryKeysBrapi } from 'constants/queryKeysBrapi';

/** Do not retry on token, plan, or rate-limit errors. */
const retryTransient = (count: number, error: unknown) =>
  error instanceof BrapiError ? error.kind === 'network' && count < 1 : count < 1;

function normalizeTicker(ticker: string | null): string | null {
  const normalized = ticker?.trim().toUpperCase() ?? '';
  return normalized.length > 0 ? normalized : null;
}

/** Current asset quote (brapi). */
export function useBrapiQuote(ticker: string | null) {
  const normalizedTicker = normalizeTicker(ticker);
  const query = useQuery({
    queryKey: queryKeysBrapi.quotes(normalizedTicker ? [normalizedTicker] : []),
    queryFn: async () => (await fetchBrapiQuotes([normalizedTicker as string]))[0] ?? null,
    enabled: !!normalizedTicker,
    staleTime: 1000 * 60 * 15,
    retry: retryTransient,
  });
  return {
    quote: query.data ?? null,
    loading: query.isLoading,
    error: query.error instanceof BrapiError ? query.error : null,
    refetch: query.refetch,
  };
}
