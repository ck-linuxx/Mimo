import { useCallback, useEffect, useRef, useState } from 'react';
import { InteractionManager } from 'react-native';
import { db } from 'db/client';
import { and, gte, isNull, lte, ne, sql } from 'drizzle-orm';
import { transactions } from 'db/schema';
import { TransactionStatusEnum } from 'types';

export interface HeatmapEntry {
  /** Day timestamp (YYYY-MM-DD as ISO string) */
  date: string;
  /** Total transaction amount for the day */
  value: number;
}

/**
 * Returns daily spending totals for the month for the Calendar Heatmap.
 * Groups all non-cancelled transactions in the period by day.
 */
export function useReportsHeatmap(year: number, month: number) {
  const [data, setData] = useState<HeatmapEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const taskRef = useRef<ReturnType<typeof InteractionManager.runAfterInteractions> | null>(null);

  const fetch = useCallback(() => {
    setLoading(true);
    setError(null);
    taskRef.current?.cancel();

    taskRef.current = InteractionManager.runAfterInteractions(() => {
      try {
      const start = new Date(year, month, 1, 0, 0, 0, 0).getTime();
      const end = new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();

      const rows = db
        .select({
          day: sql<string>`strftime('%Y-%m-%d', ${transactions.date} / 1000, 'unixepoch', 'localtime')`,
          total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)`,
        })
        .from(transactions)
        .where(
          and(
            isNull(transactions.sharedGroupId),
            gte(transactions.date, start),
            lte(transactions.date, end),
            ne(transactions.status, TransactionStatusEnum.Cancelled),
          ),
        )
        .groupBy(sql`strftime('%Y-%m-%d', ${transactions.date} / 1000, 'unixepoch', 'localtime')`)
        .orderBy(sql`strftime('%Y-%m-%d', ${transactions.date} / 1000, 'unixepoch', 'localtime')`)
        .all();

      setData(rows.map((r) => ({ date: r.day, value: r.total })));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Erro ao buscar dados do heatmap');
      } finally {
        setLoading(false);
      }
    });
  }, [year, month]);

  useEffect(() => {
    fetch();
    return () => taskRef.current?.cancel();
  }, [fetch]);

  return { data, loading, error, refetch: fetch };
}
