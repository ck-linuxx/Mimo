import { useCallback, useMemo, useState } from 'react';
import { and, asc, eq, ne } from 'drizzle-orm';
import { db } from 'db/client';
import {
  categories,
  sharedGroupMembers,
  sharedGroups,
  transactionGroups,
  transactions,
} from 'db/schema';
import { TransactionStatusEnum } from 'types';
import type {
  SharedGroup,
  SharedGroupMember,
  SharedGroupMonthlyResult,
  TransactionWithCategory,
} from 'types';
import {
  calculateMonthlyGroupSummary,
  formatPeriodKey,
  isMemberActiveAt,
} from 'utils/sharedGroups/sharedCalculations';

export interface SharedGroupDetailData {
  group: SharedGroup | null;
  members: SharedGroupMember[];
  monthlySummary: SharedGroupMonthlyResult | null;
  consolidatedTransaction: TransactionWithCategory | null;
  minYear: number;
  maxYear: number;
}

interface UseSharedGroupDetailResult {
  data: SharedGroupDetailData;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Loads full detail for a shared group in `(year, month)`, including member summaries,
 * settlement transfers, the linked consolidated main-list transaction, and available export year bounds.
 */
export function useSharedGroupDetail(
  groupId: string | null | undefined,
  year: number,
  month: number
): UseSharedGroupDetailResult {
  const [refreshKey, setRefreshKey] = useState(0);

  const refetch = useCallback(() => setRefreshKey((k) => k + 1), []);

  const result = useMemo(() => {
    void refreshKey;
    const curYear = new Date().getFullYear();
    const emptyData: SharedGroupDetailData = {
      group: null,
      members: [],
      monthlySummary: null,
      consolidatedTransaction: null,
      minYear: curYear,
      maxYear: curYear,
    };

    if (!groupId) {
      return { data: emptyData, error: null as string | null };
    }

    try {
      const group =
        db.select().from(sharedGroups).where(eq(sharedGroups.id, groupId)).get() ?? null;
      if (!group) {
        return { data: emptyData, error: null as string | null };
      }

      const members = db
        .select()
        .from(sharedGroupMembers)
        .where(eq(sharedGroupMembers.groupId, groupId))
        .orderBy(asc(sharedGroupMembers.createdAt))
        .all();

      const memberMap = new Map(members.map((m) => [m.id, m]));

      const allGroupTxs = db
        .select({
          amount: transactions.amount,
          type: transactions.type,
          date: transactions.date,
          status: transactions.status,
          sharedMemberId: transactions.sharedMemberId,
        })
        .from(transactions)
        .where(
          and(
            eq(transactions.sharedGroupId, groupId),
            ne(transactions.status, TransactionStatusEnum.Cancelled)
          )
        )
        .all();

      const monthlySummary = calculateMonthlyGroupSummary({
        year,
        month,
        group,
        members,
        transactions: allGroupTxs,
      });

      let minY = year;
      let maxY = year;
      const validYears: number[] = [];
      for (const t of allGroupTxs) {
        if (t.sharedMemberId) {
          const m = memberMap.get(t.sharedMemberId);
          if (!m || !isMemberActiveAt(m, t.date)) continue;
        }
        validYears.push(new Date(t.date).getFullYear());
      }
      if (validYears.length > 0) {
        minY = Math.min(...validYears);
        maxY = Math.max(...validYears);
      }

      const periodKey = formatPeriodKey(year, month);
      const consolidatedRow = db
        .select()
        .from(transactions)
        .leftJoin(categories, eq(transactions.categoryId, categories.id))
        .leftJoin(
          transactionGroups,
          eq(transactions.transactionGroupId, transactionGroups.id)
        )
        .where(
          and(
            eq(transactions.consolidatedSharedGroupId, groupId),
            eq(transactions.consolidatedPeriod, periodKey),
            ne(transactions.status, TransactionStatusEnum.Cancelled)
          )
        )
        .get();

      const consolidatedTransaction: TransactionWithCategory | null = consolidatedRow
        ? {
            ...consolidatedRow.transactions,
            category: consolidatedRow.categories ?? null,
            group: consolidatedRow.transaction_groups ?? null,
          }
        : null;

      return {
        data: {
          group,
          members,
          monthlySummary,
          consolidatedTransaction,
          minYear: minY,
          maxYear: maxY,
        },
        error: null as string | null,
      };
    } catch (e) {
      return {
        data: emptyData,
        error: e instanceof Error ? e.message : 'Erro ao carregar detalhes do grupo',
      };
    }
  }, [groupId, year, month, refreshKey]);

  return {
    data: result.data,
    loading: false,
    error: result.error,
    refetch,
  };
}
