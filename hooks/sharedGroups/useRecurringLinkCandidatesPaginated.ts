import { useCallback, useMemo, useState } from 'react';
import { and, desc, eq, gte, isNull, like, lte, ne, or, sql } from 'drizzle-orm';
import { db } from 'db/client';
import { categories, transactionGroups, transactions } from 'db/schema';
import { AUTO_CONSOLIDATED_NOTE } from 'services/sharedGroups/sharedGroupService';
import { GroupTypeEnum, TransactionStatusEnum } from 'types';
import type { TransactionWithCategory } from 'types';
import { getMonthRange } from 'utils/calendar';

interface UseRecurringLinkCandidatesPaginatedResult {
  data: TransactionWithCategory[];
  totalCount: number;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * DB-level paginated query of user-created main-list recurring transactions (`GroupTypeEnum.Recurring`)
 * eligible to be linked as the consolidated recurring transaction of a shared group.
 */
export function useRecurringLinkCandidatesPaginated(
  groupId: string,
  year: number,
  month: number,
  searchQuery: string,
  page: number,
  pageSize: number,
  enabled: boolean = true
): UseRecurringLinkCandidatesPaginatedResult {
  const [refreshKey, setRefreshKey] = useState(0);

  const refetch = useCallback(() => setRefreshKey((k) => k + 1), []);

  const result = useMemo(() => {
    void refreshKey;
    if (!enabled) {
      return {
        data: [] as TransactionWithCategory[],
        totalCount: 0,
        error: null as string | null,
      };
    }

    try {
      const { start: monthStart, end: monthEnd } = getMonthRange(year, month);
      const trimmed = searchQuery.trim();

      const baseWhere = and(
        isNull(transactions.sharedGroupId),
        ne(transactions.status, TransactionStatusEnum.Cancelled),
        or(
          isNull(transactions.notes),
          ne(transactions.notes, AUTO_CONSOLIDATED_NOTE)
        ),
        or(
          isNull(transactions.consolidatedSharedGroupId),
          eq(transactions.consolidatedSharedGroupId, groupId)
        ),
        gte(transactions.date, monthStart),
        lte(transactions.date, monthEnd),
        trimmed ? like(transactions.description, `%${trimmed}%`) : undefined,
        sql`EXISTS (
          SELECT 1 FROM transaction_groups tg
          WHERE tg.id = ${transactions.transactionGroupId}
            AND tg.type = ${GroupTypeEnum.Recurring}
            AND (
              tg.consolidated_shared_group_id IS NULL
              OR tg.consolidated_shared_group_id = ${groupId}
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
        .where(baseWhere)
        .orderBy(desc(transactions.date))
        .limit(pageSize)
        .offset(page * pageSize)
        .all();

      const mapped: TransactionWithCategory[] = rows.map((row) => ({
        ...row.transactions,
        category: row.categories ?? null,
        group: row.transaction_groups ?? null,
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
          e instanceof Error ? e.message : 'Erro ao buscar transações recorrentes',
      };
    }
  }, [groupId, year, month, searchQuery, page, pageSize, enabled, refreshKey]);

  return {
    data: result.data,
    totalCount: result.totalCount,
    loading: false,
    error: result.error,
    refetch,
  };
}
