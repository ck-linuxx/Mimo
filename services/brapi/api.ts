import { queryClient } from 'services/queryClient';
import { queryKeysBrapi } from 'constants/queryKeysBrapi';
import { getBrapiToken } from './credentials';
import { fetchDividends, fetchHistory, fetchQuotes } from './client';
import type { BrapiDividend, BrapiDividendKind, BrapiHistoryPoint, BrapiQuote } from './types';

const QUOTE_STALE = 1000 * 60 * 15;
const DAY_MS = 1000 * 60 * 60 * 24;

/** Free plan: 1 symbol per call. Adjust when upgrading plans. */
export const BRAPI_PLAN_MAX_SYMBOLS = 1;

export const BRAPI_HISTORY_RANGE = '3mo';

/** Quotes for multiple symbols without QueryClient caching (for use inside `useQuery`). */
export async function fetchBrapiQuotes(symbols: string[]): Promise<BrapiQuote[]> {
  const key = Array.from(new Set(symbols.map((s) => s.trim().toUpperCase()))).sort();
  return fetchQuotes(key, {
    token: await getBrapiToken(),
    maxSymbolsPerCall: BRAPI_PLAN_MAX_SYMBOLS,
  });
}

/** Price history for the last 3 months without QueryClient caching (for use inside `useQuery`). */
export async function fetchBrapiHistory(symbol: string): Promise<BrapiHistoryPoint[]> {
  const ticker = symbol.trim().toUpperCase();
  return fetchHistory(ticker, { token: await getBrapiToken(), range: BRAPI_HISTORY_RANGE });
}

/** Dividends paid since `startDate` without QueryClient caching (for use inside `useQuery`). */
export async function fetchBrapiDividends(
  symbol: string,
  kind: BrapiDividendKind,
  startDate: string
): Promise<BrapiDividend[]> {
  const ticker = symbol.trim().toUpperCase();
  return fetchDividends(ticker, kind, { token: await getBrapiToken(), startDate });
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

/** Price history for the last 3 months (weekly), 24h cache. */
export async function getHistory(symbol: string): Promise<BrapiHistoryPoint[]> {
  const ticker = symbol.trim().toUpperCase();
  return queryClient.query({
    queryKey: queryKeysBrapi.history(ticker, BRAPI_HISTORY_RANGE),
    queryFn: () => fetchBrapiHistory(ticker),
    staleTime: DAY_MS,
  });
}

/** Dividends paid since `startDate` (yyyy-mm-dd), 24h cache. */
export async function getDividends(
  symbol: string,
  kind: BrapiDividendKind,
  startDate: string
): Promise<BrapiDividend[]> {
  const ticker = symbol.trim().toUpperCase();
  return queryClient.query({
    queryKey: queryKeysBrapi.dividends(ticker, kind, startDate),
    queryFn: () => fetchBrapiDividends(ticker, kind, startDate),
    staleTime: DAY_MS,
  });
}
