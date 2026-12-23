import { queryClient } from 'services/queryClient';
import { queryKeysBrapi } from 'constants/queryKeysBrapi';
import { getBrapiToken } from './credentials';
import { fetchQuotes } from './client';
import type { BrapiQuote } from './types';

const QUOTE_STALE = 1000 * 60 * 15;

/** Free plan: 1 symbol per call. Adjust when upgrading plans. */
export const BRAPI_PLAN_MAX_SYMBOLS = 1;

/** Quotes for multiple symbols without QueryClient caching (for use inside `useQuery`). */
export async function fetchBrapiQuotes(symbols: string[]): Promise<BrapiQuote[]> {
  const key = Array.from(new Set(symbols.map((s) => s.trim().toUpperCase()))).sort();
  return fetchQuotes(key, {
    token: await getBrapiToken(),
    maxSymbolsPerCall: BRAPI_PLAN_MAX_SYMBOLS,
  });
}

/** Quotes for multiple symbols (cached via queryClient, project standard). */
export async function getQuotes(symbols: string[]): Promise<BrapiQuote[]> {
  const key = Array.from(new Set(symbols.map((s) => s.trim().toUpperCase()))).sort();
  return queryClient.query({
    queryKey: queryKeysBrapi.quotes(key),
    queryFn: () => fetchBrapiQuotes(key),
    staleTime: QUOTE_STALE,
  });
}
