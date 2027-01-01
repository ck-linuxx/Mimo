import { and, asc, eq, ne } from 'drizzle-orm';
import { db } from 'db/client';
import {
  categories,
  sharedGroupMembers,
  sharedGroups,
  transactionGroups,
  transactions,
} from 'db/schema';
import {
  FrequencyEnum,
  GroupTypeEnum,
  TransactionStatusEnum,
  TransactionTypeEnum,
  type SharedGroupMonthlyResult,
} from 'types';
import { generateId } from 'utils/generateId';
import { formatPeriodKey, parsePeriodKey } from 'utils/sharedGroups/periods';
import { round2 } from 'utils/sharedGroups/splits';
import { calculateMonthlyGroupSummary } from 'utils/sharedGroups/summary';

export const AUTO_CONSOLIDATED_NOTE = '__auto_shared_consolidated__';

/**
 * Checks whether a transaction row is an automatically managed shared-group consolidated entry.
 */
export function isAutoConsolidatedTransaction(
  tx: { notes?: string | null } | null | undefined
): boolean {
  return tx?.notes === AUTO_CONSOLIDATED_NOTE;
}

/**
 * Resolves the preferred expense category ID or falls back to `"Moradia"` or the first expense category.
 */
export function resolveDefaultExpenseCategoryId(preferredId?: string | null): string | null {
  if (preferredId) return preferredId;
  const allCats = db.select().from(categories).all();
  const moradia = allCats.find(
    (c) =>
      (c.type === 'expense' || c.type === 'both') &&
      c.name.toLowerCase().includes('moradia')
  );
  if (moradia) return moradia.id;
  const firstExpense = allCats.find((c) => c.type === 'expense' || c.type === 'both');
  return firstExpense?.id ?? null;
}

/**
 * Synchronizes the consolidated recurring transaction series in the main listing (`sharedGroupId IS NULL`)
 * for the given shared group across all relevant and future monthly occurrences.
 */
export function syncConsolidatedTransactionsForGroup(groupId: string): void {
  const group = db.select().from(sharedGroups).where(eq(sharedGroups.id, groupId)).get();
  if (!group || !group.isActive) return;

  const members = db
    .select()
    .from(sharedGroupMembers)
    .where(eq(sharedGroupMembers.groupId, groupId))
    .orderBy(asc(sharedGroupMembers.createdAt))
    .all();

  if (members.length === 0) return;

  const groupTxs = db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.sharedGroupId, groupId),
        ne(transactions.status, TransactionStatusEnum.Cancelled)
      )
    )
    .all();

  let linkedSeries =
    db
      .select()
      .from(transactionGroups)
      .where(
        and(
          eq(transactionGroups.consolidatedSharedGroupId, groupId),
          eq(transactionGroups.type, GroupTypeEnum.Recurring)
        )
      )
      .get() ?? null;

  const existingConsolidatedTxs = db
    .select()
    .from(transactions)
    .where(eq(transactions.consolidatedSharedGroupId, groupId))
    .all();

  if (!linkedSeries && existingConsolidatedTxs.length > 0) {
    const candidateGroupId = existingConsolidatedTxs.find(
      (t) => t.transactionGroupId
    )?.transactionGroupId;
    if (candidateGroupId) {
      const foundSeries = db
        .select()
        .from(transactionGroups)
        .where(
          and(
            eq(transactionGroups.id, candidateGroupId),
            eq(transactionGroups.type, GroupTypeEnum.Recurring)
          )
        )
        .get();
      if (foundSeries) {
        db.update(transactionGroups)
          .set({ consolidatedSharedGroupId: groupId })
          .where(eq(transactionGroups.id, foundSeries.id))
          .run();
        linkedSeries = { ...foundSeries, consolidatedSharedGroupId: groupId };
      }
    }
  }

  const summaryCache = new Map<string, SharedGroupMonthlyResult>();
  const getCachedSummary = (y: number, m: number): SharedGroupMonthlyResult => {
    const key = formatPeriodKey(y, m);
    const cached = summaryCache.get(key);
    if (cached) return cached;
    const computed = calculateMonthlyGroupSummary({
      year: y,
      month: m,
      group,
      members,
      transactions: groupTxs,
    });
    summaryCache.set(key, computed);
    return computed;
  };

  const uniquePeriods = new Map<string, { year: number; month: number }>();
  for (const tx of groupTxs) {
    const d = new Date(tx.date);
    const year = d.getFullYear();
    const month = d.getMonth();
    const key = formatPeriodKey(year, month);
    if (!uniquePeriods.has(key)) {
      uniquePeriods.set(key, { year, month });
    }
  }

  const validPeriodsSet = new Set<string>();
  for (const [periodKey, ym] of uniquePeriods) {
    const summary = getCachedSummary(ym.year, ym.month);
    if (summary.totalAmount > 0 || summary.ownerQuotaAmount > 0) {
      validPeriodsSet.add(periodKey);
    }
  }

  const now = Date.now();
  const today = new Date();
  const resolvedCategoryId = resolveDefaultExpenseCategoryId(group.categoryId);

  if (!linkedSeries && validPeriodsSet.size === 0 && existingConsolidatedTxs.length === 0) {
    return;
  }

  if (!linkedSeries && validPeriodsSet.size > 0) {
    const sortedPeriods = Array.from(validPeriodsSet).sort();
    const earliest = parsePeriodKey(sortedPeriods[0]) ?? {
      year: today.getFullYear(),
      month: today.getMonth(),
    };
    const latestFromTxs =
      parsePeriodKey(sortedPeriods[sortedPeriods.length - 1]) ?? earliest;

    const horizonDate = new Date(today.getFullYear(), today.getMonth() + 11, 1);
    const latestHorizon = {
      year: horizonDate.getFullYear(),
      month: horizonDate.getMonth(),
    };
    const endYear =
      latestFromTxs.year > latestHorizon.year ||
      (latestFromTxs.year === latestHorizon.year &&
        latestFromTxs.month > latestHorizon.month)
        ? latestFromTxs.year
        : latestHorizon.year;
    const endMonth =
      endYear === latestFromTxs.year &&
      (latestFromTxs.year > latestHorizon.year ||
        (latestFromTxs.year === latestHorizon.year &&
          latestFromTxs.month > latestHorizon.month))
        ? latestFromTxs.month
        : latestHorizon.month;

    const startDateTs = new Date(earliest.year, earliest.month, 10, 12, 0, 0, 0).getTime();
    const newSeriesId = generateId();

    db.insert(transactionGroups)
      .values({
        id: newSeriesId,
        type: GroupTypeEnum.Recurring,
        description: group.name,
        amount: 0,
        transactionType: TransactionTypeEnum.Expense,
        categoryId: resolvedCategoryId,
        accountId: group.accountId ?? null,
        cardId: null,
        goalId: null,
        sharedGroupId: null,
        sharedMemberId: null,
        consolidatedSharedGroupId: groupId,
        frequency: FrequencyEnum.Monthly,
        totalInstallments: null,
        startDate: startDateTs,
        isActive: true,
        createdAt: now,
      })
      .run();

    let curY = earliest.year;
    let curM = earliest.month;
    while (curY < endYear || (curY === endYear && curM <= endMonth)) {
      const periodKey = formatPeriodKey(curY, curM);
      const summary = getCachedSummary(curY, curM);
      const consolidatedAmount = round2(Math.max(0, summary.ownerQuotaAmount));
      const occDate = new Date(curY, curM, 10, 12, 0, 0, 0).getTime();

      db.insert(transactions)
        .values({
          id: generateId(),
          description: group.name,
          amount: consolidatedAmount,
          type: TransactionTypeEnum.Expense,
          date: occDate,
          dueDate: occDate,
          paidAt: null,
          status: TransactionStatusEnum.Pending,
          categoryId: resolvedCategoryId,
          accountId: group.accountId ?? null,
          cardId: null,
          goalId: null,
          goalWithdraw: false,
          transactionGroupId: newSeriesId,
          installmentNumber: null,
          notes: AUTO_CONSOLIDATED_NOTE,
          isSubscription: false,
          source: 'manual',
          sharedGroupId: null,
          sharedMemberId: null,
          consolidatedSharedGroupId: groupId,
          consolidatedPeriod: periodKey,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      curM += 1;
      if (curM > 11) {
        curM = 0;
        curY += 1;
      }
    }
    return;
  }

  if (linkedSeries) {
    const allGroupConsolidated = db
      .select()
      .from(transactions)
      .where(eq(transactions.consolidatedSharedGroupId, groupId))
      .all();

    const seriesOccurrences = db
      .select()
      .from(transactions)
      .where(eq(transactions.transactionGroupId, linkedSeries.id))
      .orderBy(asc(transactions.date))
      .all();

    const byPeriod = new Map<string, (typeof allGroupConsolidated)[number]>();
    for (const occ of allGroupConsolidated) {
      if (occ.consolidatedPeriod) {
        byPeriod.set(occ.consolidatedPeriod, occ);
      }
    }

    for (const periodKey of validPeriodsSet) {
      if (!byPeriod.has(periodKey)) {
        const parsed = parsePeriodKey(periodKey);
        if (!parsed) continue;
        const matchingUnlinked = seriesOccurrences.find((occ) => {
          if (occ.consolidatedSharedGroupId) return false;
          const d = new Date(occ.date);
          return d.getFullYear() === parsed.year && d.getMonth() === parsed.month;
        });

        if (matchingUnlinked) {
          db.update(transactions)
            .set({
              consolidatedSharedGroupId: groupId,
              consolidatedPeriod: periodKey,
              updatedAt: now,
            })
            .where(eq(transactions.id, matchingUnlinked.id))
            .run();
          byPeriod.set(periodKey, {
            ...matchingUnlinked,
            consolidatedSharedGroupId: groupId,
            consolidatedPeriod: periodKey,
          });
        } else {
          const refDay = seriesOccurrences[0]
            ? Math.min(28, new Date(seriesOccurrences[0].date).getDate())
            : 10;
          const occDate = new Date(
            parsed.year,
            parsed.month,
            refDay,
            12,
            0,
            0,
            0
          ).getTime();
          const newOccId = generateId();
          const isAuto = seriesOccurrences.some((o) => o.notes === AUTO_CONSOLIDATED_NOTE);
          db.insert(transactions)
            .values({
              id: newOccId,
              description: linkedSeries.description,
              amount: 0,
              type: linkedSeries.transactionType,
              date: occDate,
              dueDate: occDate,
              paidAt: null,
              status: TransactionStatusEnum.Pending,
              categoryId: linkedSeries.categoryId ?? resolvedCategoryId,
              accountId: linkedSeries.accountId ?? group.accountId ?? null,
              cardId: linkedSeries.cardId ?? null,
              goalId: linkedSeries.goalId ?? null,
              goalWithdraw: false,
              transactionGroupId: linkedSeries.id,
              installmentNumber: null,
              notes: isAuto ? AUTO_CONSOLIDATED_NOTE : null,
              isSubscription: false,
              source: 'manual',
              sharedGroupId: null,
              sharedMemberId: null,
              consolidatedSharedGroupId: groupId,
              consolidatedPeriod: periodKey,
              createdAt: now,
              updatedAt: now,
            })
            .run();
        }
      }
    }

    const refreshedConsolidated = db
      .select()
      .from(transactions)
      .where(eq(transactions.consolidatedSharedGroupId, groupId))
      .all();

    for (const occ of refreshedConsolidated) {
      const parsed = occ.consolidatedPeriod ? parsePeriodKey(occ.consolidatedPeriod) : null;
      const d = new Date(occ.date);
      const y = parsed?.year ?? d.getFullYear();
      const m = parsed?.month ?? d.getMonth();
      const summary = getCachedSummary(y, m);
      const nextAmount = round2(Math.max(0, summary.ownerQuotaAmount));

      if (Math.abs(occ.amount - nextAmount) >= 0.005) {
        db.update(transactions)
          .set({
            amount: nextAmount,
            updatedAt: now,
          })
          .where(eq(transactions.id, occ.id))
          .run();
      }
    }
  }
}
