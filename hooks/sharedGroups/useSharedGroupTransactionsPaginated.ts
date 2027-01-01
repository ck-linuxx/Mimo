import { useCallback, useMemo, useState } from 'react';
import { and, desc, eq, gte, lte, ne, sql } from 'drizzle-orm';
import { db } from 'db/client';
import {
  categories,
  sharedGroupMembers,
  sharedGroups,
  transactionGroups,
  transactions,
} from 'db/schema';
import { TransactionStatusEnum } from 'types';
import type { TransactionWithCategory } from 'types';
import { getMonthRange } from 'utils/calendar';

interface UseSharedGroupTransactionsPaginatedResult {
  data: TransactionWithCategory[];
  totalCount: number;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * DB-level paginated transactions for a shared group in `(year, month)`,
 * automatically excluding transactions occurring after an archived member's `archivedAt`.
 */
export function useSharedGroupTransactionsPaginated(
  groupId: string | null | undefined,
  year: number,
  month: number,
  page: number,
  pageSize: number
): UseSharedGroupTransactionsPaginatedResult {
  const [refreshKey, setRefreshKey] = useState(0);

  const refetch = useCallback(() => setRefreshKey((k) => k + 1), []);

  const result = useMemo(() => {
    void refreshKey;
    if (!groupId) {
      return {
        data: [] as TransactionWithCategory[],
        totalCount: 0,
        error: null as string | null,
      };
    }

    try {
      const { start: monthStart, end: monthEnd } = getMonthRange(year, month);

      const baseWhere = and(
        eq(transactions.sharedGroupId, groupId),
        ne(transactions.status, TransactionStatusEnum.Cancelled),
        gte(transactions.date, monthStart),
        lte(transactions.date, monthEnd),
        sql`(
          ${transactions.sharedMemberId} IS NULL
          OR EXISTS (
            SELECT 1 FROM shared_group_members m
            WHERE m.id = ${transactions.sharedMemberId}
              AND (m.archived_at IS NULL OR ${transactions.date} <= m.archived_at)
          )
        )`
      );

      const countRow = db
        .select({ count: sql<number>`COUNT(*)` })
        .from(transactions)
        .where(baseWhere)
        .get();

      const rows = db
        .select()
        .from(transactions)
        .leftJoin(categories, eq(transactions.categoryId, categories.id))
        .leftJoin(
          transactionGroups,
          eq(transactions.transactionGroupId, transactionGroups.id)
        )
        .leftJoin(sharedGroups, eq(transactions.sharedGroupId, sharedGroups.id))
        .leftJoin(
          sharedGroupMembers,
          eq(transactions.sharedMemberId, sharedGroupMembers.id)
        )
        .where(baseWhere)
        .orderBy(desc(transactions.date))
        .limit(pageSize)
        .offset(page * pageSize)
        .all();

      const mapped: TransactionWithCategory[] = rows.map((row) => ({
        ...row.transactions,
        category: row.categories ?? null,
        group: row.transaction_groups ?? null,
        sharedGroup: row.shared_groups ?? null,
        sharedMember: row.shared_group_members ?? null,
      }));

      return {
        data: mapped,
        totalCount: countRow?.count ?? 0,
        error: null as string | null,
      };
    } catch (e) {
      return {
        data: [] as TransactionWithCategory[],
        totalCount: 0,
        error:
          e instanceof Error
            ? e.message
            : 'Erro ao carregar transações compartilhadas',
      };
    }
  }, [groupId, year, month, page, pageSize, refreshKey]);

  return {
    data: result.data,
    totalCount: result.totalCount,
    loading: false,
    error: result.error,
    refetch,
  };
}
