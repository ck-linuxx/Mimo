import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getHistory } from 'services/brapi/api';
import { BrapiError, type BrapiHistoryPoint } from 'services/brapi/types';
import { getDividendsAuto } from './useBrapiAsset';
import {
  dividendKindOf,
  estimateEvolution,
  groupByMonth,
  monthsAgoIso,
  receivedDividends,
  type Investment,
  type MonthTotal,
} from 'utils/investments/investments';

export interface ReportData {
  evolution: { date: number; value: number }[];
  monthly: MonthTotal[];
  /** A block could not be computed due to token, plan, or rate-limit restrictions. */
  blocked: { history: BrapiError | null; dividends: BrapiError | null };
}

/**
 * Report: fetches history and dividends for each asset with a ticker sequentially
 * (respecting concurrency limits). Each call has its own 24-hour cache.
 */
export function useInvestmentsReport(investments: Investment[], realTotal: number) {
  const tickered = useMemo(() => investments.filter((i) => i.ticker), [investments]);
  const signature = tickered.map((i) => `${i.ticker}:${i.quantity ?? 0}`).join('|');

  const query = useQuery<ReportData>({
    queryKey: ['brapi', 'report', signature, Math.round(realTotal)],
    enabled: tickered.length > 0,
    staleTime: 1000 * 60 * 60,
    retry: false,
    queryFn: async () => {
      const histories: { investment: Investment; points: BrapiHistoryPoint[] }[] = [];
      const monthlyItems: { date: string | null; amount: number }[] = [];
      let historyError: BrapiError | null = null;
      let dividendsError: BrapiError | null = null;
      const startDate = monthsAgoIso(3);

      for (const inv of tickered) {
        const ticker = inv.ticker as string;
        if (!historyError) {
          try {
            histories.push({ investment: inv, points: await getHistory(ticker) });
          } catch (e) {
            if (e instanceof BrapiError && e.kind !== 'not_found') historyError = e;
          }
        }
        const kind = dividendKindOf(inv.cls);
        if (kind && !dividendsError) {
          try {
            const divs = await getDividendsAuto(ticker, kind, startDate);
            for (const r of receivedDividends(divs, inv.quantity)) {
              monthlyItems.push({ date: r.dividend.paymentDate, amount: r.amount });
            }
          } catch (e) {
            if (e instanceof BrapiError && e.kind !== 'not_found') dividendsError = e;
          }
        }
        if (
          (historyError &&
            (historyError.kind === 'no_token' || historyError.kind === 'rate_limit')) ||
          (dividendsError && dividendsError.kind === 'rate_limit')
        ) {
          break;
        }
      }

      return {
        evolution: estimateEvolution(histories, investments, realTotal),
        monthly: groupByMonth(monthlyItems, 3),
        blocked: { history: historyError, dividends: dividendsError },
      };
    },
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    refetch: query.refetch,
  };
}
