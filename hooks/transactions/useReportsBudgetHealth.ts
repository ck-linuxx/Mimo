import { useCallback, useEffect, useRef, useState } from 'react';
import { InteractionManager } from 'react-native';
import { db } from 'db/client';
import { and, gte, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { transactions } from 'db/schema';
import { TransactionStatusEnum, TransactionTypeEnum } from 'types';



export interface BudgetHealthData {
  /** Total amount already spent in the month (paid transactions) */
  spent: number;
  /** Total income for the month (reference) */
  income: number;
  /** Commitment percentage (spent / income * 100, capped at 100) */
  percent: number;
}

/**
 * Computes monthly budget health in 1 query using SUM(CASE WHEN type...).
 */
export function useReportsBudgetHealth(year: number, month: number) {
  const [data, setData] = useState<BudgetHealthData>({ spent: 0, income: 0, percent: 0 });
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

        const row = db
          .select({
            income: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = ${TransactionTypeEnum.Income} THEN ${transactions.amount} ELSE 0 END), 0)`,
            spent: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = ${TransactionTypeEnum.Expense} THEN ${transactions.amount} ELSE 0 END), 0)`,
          })
          .from(transactions)
          .where(
            and(
              isNull(transactions.sharedGroupId),
              ne(transactions.status, TransactionStatusEnum.Cancelled),
              or(
                and(isNull(transactions.cardId), gte(transactions.date, start), lte(transactions.date, end)),
                and(isNotNull(transactions.cardId), gte(transactions.dueDate, start), lte(transactions.dueDate, end)),
              ),
            ),
          )
          .get();

        const income = row?.income ?? 0;
        const spent = row?.spent ?? 0;
        let percent = 0;
        if (income > 0) {
          percent = Math.min(100, (spent / income) * 100);
        } else if (spent > 0) {
          percent = 100;
        }

        setData({ income, spent, percent });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Erro ao calcular saúde do orçamento');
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
