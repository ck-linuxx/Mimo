import { useCallback, useEffect, useState } from 'react';
import { db } from 'db/client';
import { and, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { transactions } from 'db/schema';
import { TransactionStatusEnum, TransactionTypeEnum } from 'types';
import { getLastNMonths } from 'utils/billingCycle';



export interface MonthlyTotal {
  label: string;
  value: number;
}

interface UseCardMonthlyTotalsResult {
  data: MonthlyTotal[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Returns monthly totals of paid expenses for a card over the last `months` months.
 * Each item contains `label` (e.g., "Abr/25") and `value` (sum in BRL).
 *
 * Return shape is compatible with BarChart.
 */
export function useCardMonthlyTotals(
  cardId: string | null | undefined,
  months: number,
): UseCardMonthlyTotalsResult {
  const [data, setData] = useState<MonthlyTotal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refetch = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    if (!cardId) {
      setData([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const buckets = getLastNMonths(months);
      const result: MonthlyTotal[] = [];

      for (const { year, month, label } of buckets) {
        const startTs = new Date(year, month, 1, 0, 0, 0, 0).getTime();
        const endTs = new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();

        const row = db
          .select({
            total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)`,
          })
          .from(transactions)
          .where(
            and(
              isNull(transactions.sharedGroupId),
              eq(transactions.cardId, cardId),
              eq(transactions.type, TransactionTypeEnum.Expense),
              eq(transactions.status, TransactionStatusEnum.Paid),
              gte(transactions.date, startTs),
              lte(transactions.date, endTs),
            ),
          )
          .get();

        result.push({ label, value: row?.total ?? 0 });
      }

      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar totais mensais');
    } finally {
      setLoading(false);
    }
  }, [cardId, months, refreshKey]);

  return { data, loading, error, refetch };
}
