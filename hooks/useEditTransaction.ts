import { useState } from 'react';
import { db } from 'db/client';
import { and, eq, gte } from 'drizzle-orm';
import { transactions, financialGoals, transactionGroups } from 'db/schema';
import { TransactionStatusEnum } from 'types';
import type { FrequencyEnum, EditScope } from 'types';
import { syncConsolidatedTransactionsForGroup } from 'services/sharedGroups/sharedGroupService';

interface EditData {
  description?: string;
  amount?: number;
  date?: number;
  dueDate?: number | null;
  status?: TransactionStatusEnum;
  paidAt?: number | null;
  frequency?: FrequencyEnum | null;
  isSubscription?: boolean;
  categoryId?: string | null;
  sharedGroupId?: string | null;
  sharedMemberId?: string | null;
}

interface EditTransactionParams {
  transactionId: string;
  transactionGroupId?: string | null;
  currentDate: number;
  scope: EditScope;
  data: EditData;
}



export function useEditTransaction() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mutate = (
    params: EditTransactionParams,
    onSuccess?: () => void,
    onError?: (err: string) => void,
  ) => {
    const { transactionId, transactionGroupId, currentDate, scope, data } = params;
    setLoading(true);
    setError(null);

    try {
      const updatedAt = Date.now();
      const payload = { ...data, updatedAt };

      const prevRecord = db
        .select({
          goalId: transactions.goalId,
          goalWithdraw: transactions.goalWithdraw,
          amount: transactions.amount,
          status: transactions.status,
          sharedGroupId: transactions.sharedGroupId,
        })
        .from(transactions)
        .where(eq(transactions.id, transactionId))
        .get();

      const affectedSharedGroupIds = new Set<string>();
      if (prevRecord?.sharedGroupId) {
        affectedSharedGroupIds.add(prevRecord.sharedGroupId);
      }
      if (data.sharedGroupId) {
        affectedSharedGroupIds.add(data.sharedGroupId);
      }

      if (scope === 'only_this' || !transactionGroupId) {
        const existing = data.status ? prevRecord : null;

        db.transaction((dbTx) => {
          dbTx.update(transactions).set(payload).where(eq(transactions.id, transactionId)).run();

          if (existing?.goalId && data.status && existing.status !== data.status) {
            const goal = dbTx
              .select({ currentAmount: financialGoals.currentAmount })
              .from(financialGoals)
              .where(eq(financialGoals.id, existing.goalId))
              .get();
            if (goal) {
              let newAmount = goal.currentAmount;
              const signed = existing.goalWithdraw ? -existing.amount : existing.amount;
              if (data.status === TransactionStatusEnum.Paid) {
                newAmount = Math.max(0, goal.currentAmount + signed);
              } else if (existing.status === TransactionStatusEnum.Paid) {
                newAmount = Math.max(0, goal.currentAmount - signed);
              }
              dbTx.update(financialGoals)
                .set({ currentAmount: newAmount, updatedAt })
                .where(eq(financialGoals.id, existing.goalId))
                .run();
            }
          }
        });
      } else if (scope === 'all_related') {
        const groupPrevRows = db
          .select({ sharedGroupId: transactions.sharedGroupId })
          .from(transactions)
          .where(eq(transactions.transactionGroupId, transactionGroupId))
          .all();
        for (const r of groupPrevRows) {
          if (r.sharedGroupId) affectedSharedGroupIds.add(r.sharedGroupId);
        }

        db.transaction((dbTx) => {
          dbTx
            .update(transactions)
            .set(payload)
            .where(eq(transactions.transactionGroupId, transactionGroupId))
            .run();

          const groupPatch: Record<string, unknown> = {};
          if (data.categoryId !== undefined) groupPatch.categoryId = data.categoryId;
          if (data.sharedGroupId !== undefined) groupPatch.sharedGroupId = data.sharedGroupId;
          if (data.sharedMemberId !== undefined) groupPatch.sharedMemberId = data.sharedMemberId;
          if (data.description !== undefined) groupPatch.description = data.description;
          if (Object.keys(groupPatch).length > 0) {
            dbTx
              .update(transactionGroups)
              .set(groupPatch)
              .where(eq(transactionGroups.id, transactionGroupId))
              .run();
          }
        });
      } else if (scope === 'from_this_forward') {
        const forwardPrevRows = db
          .select({ sharedGroupId: transactions.sharedGroupId })
          .from(transactions)
          .where(
            and(
              eq(transactions.transactionGroupId, transactionGroupId),
              gte(transactions.date, currentDate),
            ),
          )
          .all();
        for (const r of forwardPrevRows) {
          if (r.sharedGroupId) affectedSharedGroupIds.add(r.sharedGroupId);
        }

        db.transaction((dbTx) => {
          dbTx
            .update(transactions)
            .set(payload)
            .where(
              and(
                eq(transactions.transactionGroupId, transactionGroupId),
                gte(transactions.date, currentDate),
              ),
            )
            .run();

          const groupPatch: Record<string, unknown> = {};
          if (data.categoryId !== undefined) groupPatch.categoryId = data.categoryId;
          if (data.sharedGroupId !== undefined) groupPatch.sharedGroupId = data.sharedGroupId;
          if (data.sharedMemberId !== undefined) groupPatch.sharedMemberId = data.sharedMemberId;
          if (data.description !== undefined) groupPatch.description = data.description;
          if (Object.keys(groupPatch).length > 0) {
            dbTx
              .update(transactionGroups)
              .set(groupPatch)
              .where(eq(transactionGroups.id, transactionGroupId))
              .run();
          }
        });
      }

      for (const gid of affectedSharedGroupIds) {
        syncConsolidatedTransactionsForGroup(gid);
      }

      onSuccess?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Erro ao editar transação';
      setError(msg);
      onError?.(msg);
    } finally {
      setLoading(false);
    }
  };

  return { mutate, loading, error };
}
