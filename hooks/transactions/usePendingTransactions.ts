import { useState, useEffect, useCallback } from 'react';
import { db } from 'db/client';
import { and, eq, isNull, lte, asc, sql } from 'drizzle-orm';
import { transactions, categories, transactionGroups } from 'db/schema';
import { TransactionStatusEnum } from 'types';
import type { TransactionWithCategory } from 'types/transactionView';

interface UsePendingTransactionsResult {
  data: TransactionWithCategory[];
  totalCount: number;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Returns today's pending and overdue transactions (date <= today).
 * Ordered by date ASC → overdue first.
 * Supports Drizzle limit/offset pagination.
 */
export function usePendingTransactions(
  limit: number,
  offset: number,
): UsePendingTransactionsResult {
  const [data, setData] = useState<TransactionWithCategory[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(() => {
    setLoading(true);
    setError(null);
    try {
      const startOfTomorrow = new Date();
      startOfTomorrow.setHours(0, 0, 0, 0);
      startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
      const cutoff = startOfTomorrow.getTime();

      const whereClause = and(
        isNull(transactions.sharedGroupId),
        eq(transactions.status, TransactionStatusEnum.Pending),
        lte(transactions.date, cutoff),
      );

      const countResult = db
        .select({ count: sql<number>`count(*)` })
        .from(transactions)
        .where(whereClause)
        .get();

      setTotalCount(countResult?.count ?? 0);

      const rows = db
        .select()
        .from(transactions)
        .leftJoin(categories, eq(transactions.categoryId, categories.id))
        .leftJoin(transactionGroups, eq(transactions.transactionGroupId, transactionGroups.id))
        .where(whereClause)
        .orderBy(asc(transactions.date))
        .limit(limit)
        .offset(offset)
        .all();

      const result: TransactionWithCategory[] = rows.map((row) => ({
        ...row.transactions,
        category: row.categories ?? null,
        group: row.transaction_groups ?? null,
      }));

      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao buscar transações pendentes');
    } finally {
      setLoading(false);
    }
  }, [limit, offset]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, totalCount, loading, error, refetch: fetch };
}
