import { useState, useMemo, useCallback } from 'react';
import { db } from 'db/client';
import { and, or, gte, lte, lt, gt, isNotNull, isNull, desc, eq, ne } from 'drizzle-orm';
import { transactions, categories, transactionGroups, cards } from 'db/schema';
import { TransactionStatusEnum } from 'types';
import type { TransactionWithCategory } from 'types/transactionView';

export interface CardBillingGroup {
  cardId: string;
  cardName: string;
  cardColor: string | null;
  transactions: TransactionWithCategory[];
  total: number;
}

export function useTransactions(year: number, month: number) {
  const [refreshKey, setRefreshKey] = useState(0);

  const refetch = useCallback(() => setRefreshKey((k) => k + 1), []);

  const result = useMemo(() => {
    void refreshKey;
    try {
      const monthStart = new Date(year, month, 1, 0, 0, 0, 0).getTime();
      const monthEnd = new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();

      const rows = db
        .select()
        .from(transactions)
        .leftJoin(categories, eq(transactions.categoryId, categories.id))
        .leftJoin(transactionGroups, eq(transactions.transactionGroupId, transactionGroups.id))
        .where(
          and(
            isNull(transactions.sharedGroupId),
            ne(transactions.status, TransactionStatusEnum.Cancelled),
            gte(transactions.date, monthStart),
            lte(transactions.date, monthEnd),
          ),
        )
        .orderBy(desc(transactions.date))
        .all();

      const mappedData: TransactionWithCategory[] = rows.map((row) => ({
        ...row.transactions,
        category: row.categories ?? null,
        group: row.transaction_groups ?? null,
      }));

      const billingRows = db
        .select()
        .from(transactions)
        .leftJoin(categories, eq(transactions.categoryId, categories.id))
        .leftJoin(transactionGroups, eq(transactions.transactionGroupId, transactionGroups.id))
        .leftJoin(cards, eq(transactions.cardId, cards.id))
        .where(
          and(
            isNull(transactions.sharedGroupId),
            ne(transactions.status, TransactionStatusEnum.Cancelled),
            isNotNull(transactions.cardId),
            gte(transactions.dueDate, monthStart),
            lte(transactions.dueDate, monthEnd),
            or(
              lt(transactions.date, monthStart),
              gt(transactions.date, monthEnd),
            ),
          ),
        )
        .orderBy(desc(transactions.date))
        .all();

      const billingMap = new Map<string, CardBillingGroup>();

      for (const row of billingRows) {
        const tx = row.transactions;
        if (!tx.cardId) continue;

        const existing = billingMap.get(tx.cardId);
        const txWithCategory: TransactionWithCategory = {
          ...tx,
          category: row.categories ?? null,
          group: row.transaction_groups ?? null,
        };

        if (existing) {
          existing.transactions.push(txWithCategory);
          existing.total += tx.amount;
        } else {
          billingMap.set(tx.cardId, {
            cardId: tx.cardId,
            cardName: row.cards?.name ?? 'Cartão',
            cardColor: row.cards?.color ?? null,
            transactions: [txWithCategory],
            total: tx.amount,
          });
        }
      }

      return {
        data: mappedData,
        cardBillingData: Array.from(billingMap.values()),
        error: null as string | null,
      };
    } catch (e) {
      return {
        data: [] as TransactionWithCategory[],
        cardBillingData: [] as CardBillingGroup[],
        error: e instanceof Error ? e.message : 'Erro ao buscar transações',
      };
    }
  }, [year, month, refreshKey]);

  return {
    data: result.data,
    cardBillingData: result.cardBillingData,
    loading: false,
    error: result.error,
    refetch,
  };
}
