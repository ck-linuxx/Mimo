import { useCallback, useEffect, useState } from 'react';
import { db } from 'db/client';
import { and, desc, eq, gte, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { categories, transactionGroups, transactions } from 'db/schema';
import { TransactionStatusEnum } from 'types';
import type { TransactionWithCategory } from 'types/transactionView';

interface UseAccountTransactionsPaginatedResult {
  data: TransactionWithCategory[];
  totalCount: number;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Paginated list of transactions for an account and its linked cards for a given month,
 * excluding cancelled ones, ordered by date descending.
 * True pagination via Drizzle limit/offset — no in-memory slicing.
 *
 * COUNT: COUNT(*) only with the same where clause — no JOINs, no extra fields.
 */
export function useAccountTransactionsPaginated(
  accountId: string | null | undefined,
  linkedCardIds: string[],
  year: number,
  month: number,
  page: number,
  pageSize: number,
): UseAccountTransactionsPaginatedResult {
  const [data, setData] = useState<TransactionWithCategory[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refetch = useCallback(() => setRefreshKey((k) => k + 1), []);

  const linkedCardIdsKey = linkedCardIds.join(',');

  useEffect(() => {
    if (!accountId) {
      setData([]);
      setTotalCount(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const monthStartTs = new Date(year, month, 1, 0, 0, 0, 0).getTime();
      const monthEndTs   = new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();

      const ownerFilter =
        linkedCardIds.length > 0
          ? or(
              eq(transactions.accountId, accountId),
              inArray(transactions.cardId, linkedCardIds),
            )
          : eq(transactions.accountId, accountId);

      const baseWhere = and(
        isNull(transactions.sharedGroupId),
        ne(transactions.status, TransactionStatusEnum.Cancelled),
        gte(transactions.date, monthStartTs),
        lte(transactions.date, monthEndTs),
        ownerFilter,
      );

      const countRow = db
        .select({ count: sql<number>`COUNT(*)` })
        .from(transactions)
        .where(baseWhere)
        .get();

      setTotalCount(countRow?.count ?? 0);

      const rows = db
        .select()
        .from(transactions)
        .leftJoin(categories, eq(transactions.categoryId, categories.id))
        .leftJoin(transactionGroups, eq(transactions.transactionGroupId, transactionGroups.id))
        .where(baseWhere)
        .orderBy(desc(transactions.date))
        .limit(pageSize)
        .offset(page * pageSize)
        .all();

      setData(
        rows.map((row) => ({
          ...row.transactions,
          category: row.categories ?? null,
          group: row.transaction_groups ?? null,
        })),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar transações da conta');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, linkedCardIdsKey, year, month, page, pageSize, refreshKey]);

  return { data, totalCount, loading, error, refetch };
}
