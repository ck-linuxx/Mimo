import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getDividends, getHistory, getQuotes } from 'services/brapi/api';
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

/** 12-month dividends; tries `kind` and, for FIIs that are FIAGRO/FI-Infra (400), falls back to the funds endpoint. */
export async function getDividendsAuto(
  ticker: string,
  kind: BrapiDividendKind,
  startDate: string
): Promise<BrapiDividend[]> {
  try {
    return await getDividends(ticker, kind, startDate);
  } catch (e) {
    if (kind === 'fii' && e instanceof BrapiError && e.status === 400) {
      return getDividends(ticker, 'fund', startDate);
    }
    throw e;
  }
}

/** Current asset quote (brapi). */
export function useBrapiQuote(ticker: string | null) {
  const query = useQuery({
    queryKey: queryKeysBrapi.quotes(ticker ? [ticker] : []),
    queryFn: async () => (await getQuotes([ticker as string]))[0] ?? null,
    enabled: !!ticker,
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
  const query = useQuery({
    queryKey: queryKeysBrapi.history(ticker ?? '', '3mo'),
    queryFn: () => getHistory(ticker as string),
    enabled: !!ticker,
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
  const kind = dividendKindOf(cls);
  const startDate = useMemo(() => monthsAgoIso(12), []);
  const query = useQuery({
    queryKey: queryKeysBrapi.dividends(ticker ?? '', kind ?? 'none', startDate),
    queryFn: () => getDividendsAuto(ticker as string, kind as BrapiDividendKind, startDate),
    enabled: !!ticker && !!kind,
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
