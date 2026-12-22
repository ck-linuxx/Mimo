import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BRAPI_HISTORY_RANGE,
  fetchBrapiDividends,
  fetchBrapiHistory,
  fetchBrapiQuotes,
  getDividends,
} from 'services/brapi/api';
import { BrapiError, type BrapiDividend, type BrapiDividendKind } from 'services/brapi/types';
import { queryKeysBrapi } from 'constants/queryKeysBrapi';
import {
  dividendKindOf,
  dividendYieldPercent,
  monthsAgoIso,
  type InvestmentClass,
} from 'utils/investments/investments';

/** Do not retry on token, plan, or rate-limit errors. */
const retryTransient = (count: number, error: unknown) =>
  error instanceof BrapiError ? error.kind === 'network' && count < 1 : count < 1;

function normalizeTicker(ticker: string | null): string | null {
  const normalized = ticker?.trim().toUpperCase() ?? '';
  return normalized.length > 0 ? normalized : null;
}

async function fetchDividendsWithFallback(
  fetcher: typeof getDividends,
  ticker: string,
  kind: BrapiDividendKind,
  startDate: string
): Promise<BrapiDividend[]> {
  try {
    return await fetcher(ticker, kind, startDate);
  } catch (e) {
    if (kind === 'fii' && e instanceof BrapiError && e.status === 400) {
      return fetcher(ticker, 'fund', startDate);
    }
    throw e;
  }
}

/** 12-month dividends; tries `kind` and, for FIIs that are FIAGRO/FI-Infra (400), falls back to the funds endpoint. */
export async function getDividendsAuto(
  ticker: string,
  kind: BrapiDividendKind,
  startDate: string
): Promise<BrapiDividend[]> {
  return fetchDividendsWithFallback(getDividends, ticker, kind, startDate);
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

/** Fixed 3-month history (weekly). */
export function useBrapiHistory(ticker: string | null) {
  const normalizedTicker = normalizeTicker(ticker);
  const query = useQuery({
    queryKey: queryKeysBrapi.history(normalizedTicker ?? '', BRAPI_HISTORY_RANGE),
    queryFn: () => fetchBrapiHistory(normalizedTicker as string),
    enabled: !!normalizedTicker,
    staleTime: 1000 * 60 * 60 * 24,
    retry: retryTransient,
  });
  return {
    points: query.data ?? [],
    loading: query.isLoading,
    error: query.error instanceof BrapiError ? query.error : null,
    refetch: query.refetch,
  };
}

/** Dividends: 3 months for the list/chart and 12 months for dividend yield (single call). */
export function useBrapiDividends(
  ticker: string | null,
  cls: InvestmentClass,
  price: number | null
) {
  const normalizedTicker = normalizeTicker(ticker);
  const kind = dividendKindOf(cls);
  const startDate = useMemo(() => monthsAgoIso(12), []);
  const query = useQuery({
    queryKey: queryKeysBrapi.dividends(normalizedTicker ?? '', kind ?? 'none', startDate),
    queryFn: () =>
      fetchDividendsWithFallback(
        fetchBrapiDividends,
        normalizedTicker as string,
        kind as BrapiDividendKind,
        startDate
      ),
    enabled: !!normalizedTicker && !!kind,
    staleTime: 1000 * 60 * 60 * 24,
    retry: retryTransient,
  });

  const last12 = query.data ?? [];
  const threeMonthsAgo = useMemo(() => monthsAgoIso(3), []);
  const last3 = last12.filter((d) => (d.paymentDate ?? '') >= threeMonthsAgo);
  const today = new Date().toISOString();
  const paid12 = last12.filter((d) => (d.paymentDate ?? '9999') <= today);

  return {
    supported: !!kind,
    dividends3m: last3,
    dividendYield: dividendYieldPercent(paid12, price),
    loading: query.isLoading,
    error: query.error instanceof BrapiError ? query.error : null,
    refetch: query.refetch,
  };
}
