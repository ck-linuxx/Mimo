import { useQuery } from '@tanstack/react-query';
import { getQuotes } from 'services/brapi/api';
import { queryKeysBrapi } from 'constants/queryKeysBrapi';
import { BrapiError, type BrapiQuote } from 'services/brapi/types';

/** Quotes by ticker (single call for all). `quotes` is indexed by `requestedSymbol`. */
export function useBrapiQuotes(symbols: string[]) {
  const key = Array.from(
    new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean))
  ).sort();
  const query = useQuery({
    queryKey: queryKeysBrapi.quotes(key),
    queryFn: () => getQuotes(key),
    enabled: key.length > 0,
    staleTime: 1000 * 60 * 15,
    retry: (count, error) =>
      !(error instanceof BrapiError && error.kind !== 'network' && error.kind !== 'server') &&
      count < 1,
  });

  const quotes: Record<string, BrapiQuote> = {};
  for (const q of query.data ?? []) quotes[q.requestedSymbol] = q;

  return {
    quotes,
    loading: query.isLoading,
    error: query.error instanceof BrapiError ? query.error : null,
    refetch: query.refetch,
  };
}
