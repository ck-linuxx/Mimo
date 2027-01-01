import { and, asc, eq, gte, inArray, isNull, ne, or } from 'drizzle-orm';
import { db, expo } from 'db/client';
import { transactionGroups, transactions } from 'db/schema';
import { GroupTypeEnum, TransactionStatusEnum } from 'types';
import { formatPeriodKey } from 'utils/sharedGroups/periods';
import {
  AUTO_CONSOLIDATED_NOTE,
  syncConsolidatedTransactionsForGroup,
} from './consolidationService';

/**
 * Links an existing main-list recurring transaction to a shared group, propagating
 * the link (`consolidatedSharedGroupId` + `consolidatedPeriod`) to the selected occurrence
 * and all future occurrences of that recurring series.
 */
export function linkExistingRecurringTransactionToSharedGroup(params: {
  groupId: string;
  targetTransactionId: string;
}): void {
  const { groupId, targetTransactionId } = params;

  const targetTx = db
    .select()
    .from(transactions)
    .where(eq(transactions.id, targetTransactionId))
    .get();
  if (!targetTx) {
    throw new Error('Transação selecionada não encontrada.');
  }
  if (targetTx.sharedGroupId) {
    throw new Error(
      'Não é possível vincular uma transação que já pertence internamente a um grupo.'
    );
  }
  if (!targetTx.transactionGroupId) {
    throw new Error(
      'Somente transações recorrentes podem ser vinculadas ao rateio do grupo.'
    );
  }

  const targetSeries = db
    .select()
    .from(transactionGroups)
    .where(eq(transactionGroups.id, targetTx.transactionGroupId))
    .get();

  if (!targetSeries || targetSeries.type !== GroupTypeEnum.Recurring) {
    throw new Error('Somente transações do tipo recorrente podem ser vinculadas.');
  }

  if (
    targetSeries.consolidatedSharedGroupId &&
    targetSeries.consolidatedSharedGroupId !== groupId
  ) {
    throw new Error(
      'Esta transação recorrente já está vinculada a outro grupo compartilhado.'
    );
  }

  const targetDate = new Date(targetTx.date);
  const selectedYear = targetDate.getFullYear();
  const selectedMonth = targetDate.getMonth();
  const selectedPeriodKey = formatPeriodKey(selectedYear, selectedMonth);
  const startOfSelectedMonth = new Date(
    selectedYear,
    selectedMonth,
    1,
    0,
    0,
    0,
    0
  ).getTime();

  const now = Date.now();

  expo.withTransactionSync(() => {
    const previousSeriesList = db
      .select()
      .from(transactionGroups)
      .where(eq(transactionGroups.consolidatedSharedGroupId, groupId))
      .all();

    for (const prevSeries of previousSeriesList) {
      if (prevSeries.id === targetSeries.id) continue;
      db.update(transactionGroups)
        .set({ consolidatedSharedGroupId: null })
        .where(eq(transactionGroups.id, prevSeries.id))
        .run();

      const prevOccurrences = db
        .select()
        .from(transactions)
        .where(
          and(
            eq(transactions.transactionGroupId, prevSeries.id),
            eq(transactions.consolidatedSharedGroupId, groupId),
            or(
              gte(transactions.date, startOfSelectedMonth),
              gte(transactions.consolidatedPeriod, selectedPeriodKey)
            )
          )
        )
        .all();

      const autoUnpaidIds = prevOccurrences
        .filter(
          (o) =>
            o.notes === AUTO_CONSOLIDATED_NOTE &&
            o.status !== TransactionStatusEnum.Paid
        )
        .map((o) => o.id);
      const manualOrPaidIds = prevOccurrences
        .filter((o) => !autoUnpaidIds.includes(o.id))
        .map((o) => o.id);

      if (autoUnpaidIds.length > 0) {
        db.delete(transactions).where(inArray(transactions.id, autoUnpaidIds)).run();
      }
      if (manualOrPaidIds.length > 0) {
        db.update(transactions)
          .set({
            consolidatedSharedGroupId: null,
            consolidatedPeriod: null,
            updatedAt: now,
          })
          .where(inArray(transactions.id, manualOrPaidIds))
          .run();
      }

      const remainingInPrev = db
        .select({ id: transactions.id })
        .from(transactions)
        .where(eq(transactions.transactionGroupId, prevSeries.id))
        .all();
      if (remainingInPrev.length === 0) {
        db.delete(transactionGroups).where(eq(transactionGroups.id, prevSeries.id)).run();
      }
    }

    db.update(transactions)
      .set({
        consolidatedSharedGroupId: null,
        consolidatedPeriod: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(transactions.consolidatedSharedGroupId, groupId),
          or(
            gte(transactions.date, startOfSelectedMonth),
            gte(transactions.consolidatedPeriod, selectedPeriodKey)
          )
        )
      )
      .run();

    const remainingHistorical = db
      .select({ consolidatedPeriod: transactions.consolidatedPeriod })
      .from(transactions)
      .where(eq(transactions.consolidatedSharedGroupId, groupId))
      .all();

    const assignedPeriods = new Set<string>();
    for (const row of remainingHistorical) {
      if (row.consolidatedPeriod) {
        assignedPeriods.add(row.consolidatedPeriod);
      }
    }

    db.update(transactionGroups)
      .set({ consolidatedSharedGroupId: groupId })
      .where(eq(transactionGroups.id, targetSeries.id))
      .run();

    const futureAndCurrentOccurrences = db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.transactionGroupId, targetSeries.id),
          isNull(transactions.sharedGroupId),
          ne(transactions.status, TransactionStatusEnum.Cancelled),
          gte(transactions.date, startOfSelectedMonth)
        )
      )
      .orderBy(asc(transactions.date))
      .all();

    for (const occ of futureAndCurrentOccurrences) {
      const d = new Date(occ.date);
      const periodKey = formatPeriodKey(d.getFullYear(), d.getMonth());
      if (assignedPeriods.has(periodKey)) continue;
      assignedPeriods.add(periodKey);

      db.update(transactions)
        .set({
          consolidatedSharedGroupId: groupId,
          consolidatedPeriod: periodKey,
          updatedAt: now,
        })
        .where(eq(transactions.id, occ.id))
        .run();
    }

    syncConsolidatedTransactionsForGroup(groupId);
  });
}

/**
 * Detaches a manually linked recurring transaction series from the shared group from `(year, month)`
 * onward and restores the group's automatic consolidated recurring entry.
 */
export function unlinkRecurringTransactionFromSharedGroup(params: {
  groupId: string;
  year: number;
  month: number;
}): void {
  const { groupId, year, month } = params;
  const selectedPeriodKey = formatPeriodKey(year, month);
  const startOfSelectedMonth = new Date(year, month, 1, 0, 0, 0, 0).getTime();
  const now = Date.now();

  expo.withTransactionSync(() => {
    db.update(transactionGroups)
      .set({ consolidatedSharedGroupId: null })
      .where(eq(transactionGroups.consolidatedSharedGroupId, groupId))
      .run();

    const forwardConsolidated = db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.consolidatedSharedGroupId, groupId),
          or(
            gte(transactions.date, startOfSelectedMonth),
            gte(transactions.consolidatedPeriod, selectedPeriodKey)
          )
        )
      )
      .all();

    const autoUnpaidIds = forwardConsolidated
      .filter(
        (o) =>
          o.notes === AUTO_CONSOLIDATED_NOTE &&
          o.status !== TransactionStatusEnum.Paid
      )
      .map((o) => o.id);
    const manualOrPaidIds = forwardConsolidated
      .filter((o) => !autoUnpaidIds.includes(o.id))
      .map((o) => o.id);

    if (autoUnpaidIds.length > 0) {
      db.delete(transactions).where(inArray(transactions.id, autoUnpaidIds)).run();
    }
    if (manualOrPaidIds.length > 0) {
      db.update(transactions)
        .set({
          consolidatedSharedGroupId: null,
          consolidatedPeriod: null,
          updatedAt: now,
        })
        .where(inArray(transactions.id, manualOrPaidIds))
        .run();
    }

    syncConsolidatedTransactionsForGroup(groupId);
  });
}
