import { and, asc, eq, gte, inArray, isNull, ne, or } from 'drizzle-orm';
import { db, expo } from 'db/client';
import {
  categories,
  sharedGroupMembers,
  sharedGroups,
  transactionGroups,
  transactions,
  type SharedGroup,
  type SharedGroupMember,
} from 'db/schema';
import {
  FrequencyEnum,
  GroupTypeEnum,
  TransactionStatusEnum,
  TransactionTypeEnum,
  type SharedGroupMonthlyResult,
} from 'types';
import { getMonthRange } from 'utils/calendar';
import { PRESET_COLORS } from 'utils/categoryConstants';
import { generateId } from 'utils/generateId';
import {
  appendSplitHistory,
  calculateMonthlyGroupSummary,
  computeEqualPercentages,
  formatPeriodKey,
  parsePeriodKey,
  pickNextMemberColor,
  round2,
} from 'utils/sharedGroups/sharedCalculations';

export const AUTO_CONSOLIDATED_NOTE = '__auto_shared_consolidated__';

/**
 * Checks whether a transaction row is an automatically managed shared-group consolidated entry.
 */
export function isAutoConsolidatedTransaction(
  tx: { notes?: string | null } | null | undefined
): boolean {
  return tx?.notes === AUTO_CONSOLIDATED_NOTE;
}

function resolvePeriodEffectiveFrom(
  members: Pick<SharedGroupMember, 'archivedAt'>[],
  year: number,
  month: number,
  now: number
): { effectiveFrom: number; replaceUntil: number } {
  const { start: monthStart, end: monthEnd } = getMonthRange(year, month);
  let latestArchiveInMonth = -1;
  for (const m of members) {
    if (
      m.archivedAt != null &&
      m.archivedAt >= monthStart &&
      m.archivedAt <= monthEnd &&
      m.archivedAt > latestArchiveInMonth
    ) {
      latestArchiveInMonth = m.archivedAt;
    }
  }
  const effectiveFrom =
    latestArchiveInMonth >= monthStart ? latestArchiveInMonth + 1 : monthStart;
  return {
    effectiveFrom,
    replaceUntil: Math.max(monthEnd, now),
  };
}

export interface CreateSharedGroupInput {
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  categoryId?: string | null;
  accountId?: string | null;
  ownerAlias?: string | null;
  ownerColor?: string;
  otherMembers: {
    name: string;
    color?: string;
  }[];
}

export interface UpdateSharedGroupMetaInput {
  groupId: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  categoryId?: string | null;
  accountId?: string | null;
  ownerAlias?: string | null;
  ownerColor?: string;
}

function resolveDefaultExpenseCategoryId(preferredId?: string | null): string | null {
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
    const candidateGroupId = existingConsolidatedTxs.find((t) => t.transactionGroupId)?.transactionGroupId;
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
    const latestFromTxs = parsePeriodKey(sortedPeriods[sortedPeriods.length - 1]) ?? earliest;

    const horizonDate = new Date(today.getFullYear(), today.getMonth() + 11, 1);
    const latestHorizon = { year: horizonDate.getFullYear(), month: horizonDate.getMonth() };
    const endYear =
      latestFromTxs.year > latestHorizon.year ||
      (latestFromTxs.year === latestHorizon.year && latestFromTxs.month > latestHorizon.month)
        ? latestFromTxs.year
        : latestHorizon.year;
    const endMonth =
      endYear === latestFromTxs.year &&
      (latestFromTxs.year > latestHorizon.year ||
        (latestFromTxs.year === latestHorizon.year && latestFromTxs.month > latestHorizon.month))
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
          const occDate = new Date(parsed.year, parsed.month, refDay, 12, 0, 0, 0).getTime();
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
    throw new Error('Não é possível vincular uma transação que já pertence internamente a um grupo.');
  }
  if (!targetTx.transactionGroupId) {
    throw new Error('Somente transações recorrentes podem ser vinculadas ao rateio do grupo.');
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
          .set({ consolidatedSharedGroupId: null, consolidatedPeriod: null, updatedAt: now })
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
      .set({ consolidatedSharedGroupId: null, consolidatedPeriod: null, updatedAt: now })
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
        .set({ consolidatedSharedGroupId: null, consolidatedPeriod: null, updatedAt: now })
        .where(inArray(transactions.id, manualOrPaidIds))
        .run();
    }

    syncConsolidatedTransactionsForGroup(groupId);
  });
}

/**
 * Creates a new shared group with the owner participant ("Eu", plus optional user-entered alias)
 * and at least one additional participant, initializing equal percentage splits.
 */
export function createSharedGroup(input: CreateSharedGroupInput): SharedGroup {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error('Informe o nome do grupo compartilhado.');
  }

  const validOthers = input.otherMembers
    .map((m) => ({ name: m.name.trim(), color: m.color }))
    .filter((m) => m.name.length > 0);

  if (validOthers.length === 0) {
    throw new Error('Adicione ao menos mais uma pessoa ao grupo.');
  }

  const now = Date.now();
  const groupId = generateId();
  const ownerId = generateId();
  const ownerColor = input.ownerColor || PRESET_COLORS[2];
  const usedColors = [ownerColor];

  const otherDrafts = validOthers.map((m) => {
    const color = m.color || pickNextMemberColor(usedColors);
    usedColors.push(color);
    return {
      id: generateId(),
      name: m.name,
      color,
    };
  });

  const allMemberIds = [ownerId, ...otherDrafts.map((m) => m.id)];
  const equalSplits = computeEqualPercentages(allMemberIds, ownerId);

  const initialHistoryJson = JSON.stringify([
    {
      effectiveFrom: 0,
      splits: equalSplits,
    },
  ]);

  const resolvedCategoryId = resolveDefaultExpenseCategoryId(input.categoryId);

  const newGroup: SharedGroup = {
    id: groupId,
    name: cleanName,
    description: input.description?.trim() ? input.description.trim() : null,
    icon: input.icon ?? 'users',
    color: input.color ?? PRESET_COLORS[2],
    categoryId: resolvedCategoryId,
    accountId: input.accountId ?? null,
    splitHistoryJson: initialHistoryJson,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  expo.withTransactionSync(() => {
    db.insert(sharedGroups).values(newGroup).run();

    db.insert(sharedGroupMembers)
      .values({
        id: ownerId,
        groupId,
        name: 'Eu',
        alias: input.ownerAlias?.trim() ? input.ownerAlias.trim() : null,
        isOwner: true,
        percentage: equalSplits[ownerId],
        color: ownerColor,
        archivedAt: null,
        createdAt: now,
      })
      .run();

    otherDrafts.forEach((draft, idx) => {
      db.insert(sharedGroupMembers)
        .values({
          id: draft.id,
          groupId,
          name: draft.name,
          alias: null,
          isOwner: false,
          percentage: equalSplits[draft.id],
          color: draft.color,
          archivedAt: null,
          createdAt: now + idx + 1,
        })
        .run();
    });
  });

  return newGroup;
}

/**
 * Updates shared group metadata and the owner's alias/color.
 */
export function updateSharedGroupMeta(input: UpdateSharedGroupMetaInput): void {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error('Informe o nome do grupo.');
  }

  const now = Date.now();

  expo.withTransactionSync(() => {
    db.update(sharedGroups)
      .set({
        name: cleanName,
        description: input.description?.trim() ? input.description.trim() : null,
        icon: input.icon ?? 'users',
        color: input.color ?? PRESET_COLORS[2],
        categoryId: input.categoryId ?? null,
        accountId: input.accountId ?? null,
        updatedAt: now,
      })
      .where(eq(sharedGroups.id, input.groupId))
      .run();

    const owner = db
      .select()
      .from(sharedGroupMembers)
      .where(
        and(
          eq(sharedGroupMembers.groupId, input.groupId),
          eq(sharedGroupMembers.isOwner, true)
        )
      )
      .get();

    if (owner) {
      db.update(sharedGroupMembers)
        .set({
          alias: input.ownerAlias !== undefined ? (input.ownerAlias?.trim() || null) : owner.alias,
          color: input.ownerColor ?? owner.color,
        })
        .where(eq(sharedGroupMembers.id, owner.id))
        .run();
    }

    const autoSeries = db
      .select()
      .from(transactionGroups)
      .where(eq(transactionGroups.consolidatedSharedGroupId, input.groupId))
      .get();

    if (autoSeries) {
      const autoOccurrences = db
        .select()
        .from(transactions)
        .where(
          and(
            eq(transactions.transactionGroupId, autoSeries.id),
            eq(transactions.notes, AUTO_CONSOLIDATED_NOTE),
            ne(transactions.status, TransactionStatusEnum.Paid)
          )
        )
        .all();

      if (autoOccurrences.length > 0) {
        const nextCategoryId =
          input.categoryId !== undefined ? (input.categoryId ?? null) : autoSeries.categoryId;
        const nextAccountId =
          input.accountId !== undefined ? (input.accountId ?? null) : autoSeries.accountId;

        db.update(transactionGroups)
          .set({
            description: cleanName,
            categoryId: nextCategoryId,
            accountId: nextAccountId,
          })
          .where(eq(transactionGroups.id, autoSeries.id))
          .run();

        db.update(transactions)
          .set({
            description: cleanName,
            categoryId: nextCategoryId,
            accountId: nextAccountId,
            updatedAt: now,
          })
          .where(inArray(transactions.id, autoOccurrences.map((o) => o.id)))
          .run();
      }
    }

    syncConsolidatedTransactionsForGroup(input.groupId);
  });
}

/**
 * Adds a new participant to an existing shared group and redistributes active percentages equally.
 */
export function addSharedGroupMember(params: {
  groupId: string;
  name: string;
  color?: string;
  year?: number;
  month?: number;
}): SharedGroupMember {
  const cleanName = params.name.trim();
  if (!cleanName) {
    throw new Error('Informe o nome da pessoa.');
  }

  const group = db
    .select()
    .from(sharedGroups)
    .where(eq(sharedGroups.id, params.groupId))
    .get();
  if (!group) {
    throw new Error('Grupo não encontrado.');
  }

  const existingMembers = db
    .select()
    .from(sharedGroupMembers)
    .where(eq(sharedGroupMembers.groupId, params.groupId))
    .all();

  const owner = existingMembers.find((m) => m.isOwner);
  const activeMembers = existingMembers.filter((m) => m.archivedAt == null);
  const resolvedColor =
    params.color || pickNextMemberColor(existingMembers.map((m) => m.color));

  const now = Date.now();
  const today = new Date(now);
  const targetYear = params.year ?? today.getFullYear();
  const targetMonth = params.month ?? today.getMonth();
  const { effectiveFrom, replaceUntil } = resolvePeriodEffectiveFrom(
    existingMembers,
    targetYear,
    targetMonth,
    now
  );

  const newMemberId = generateId();
  const nextActiveIds = [...activeMembers.map((m) => m.id), newMemberId];
  const nextSplits = computeEqualPercentages(nextActiveIds, owner?.id);
  const nextHistory = appendSplitHistory(
    group.splitHistoryJson,
    nextSplits,
    effectiveFrom,
    replaceUntil
  );

  const created: SharedGroupMember = {
    id: newMemberId,
    groupId: params.groupId,
    name: cleanName,
    alias: null,
    isOwner: false,
    percentage: nextSplits[newMemberId],
    color: resolvedColor,
    archivedAt: null,
    createdAt: now,
  };

  expo.withTransactionSync(() => {
    db.insert(sharedGroupMembers).values(created).run();

    for (const active of activeMembers) {
      db.update(sharedGroupMembers)
        .set({ percentage: nextSplits[active.id] })
        .where(eq(sharedGroupMembers.id, active.id))
        .run();
    }

    db.update(sharedGroups)
      .set({ splitHistoryJson: nextHistory, updatedAt: now })
      .where(eq(sharedGroups.id, params.groupId))
      .run();

    syncConsolidatedTransactionsForGroup(params.groupId);
  });

  return created;
}

/**
 * Updates a participant's name, user alias (when owner), or individual color.
 */
export function updateSharedGroupMemberDetails(params: {
  memberId: string;
  name?: string;
  alias?: string | null;
  color?: string;
}): void {
  const member = db
    .select()
    .from(sharedGroupMembers)
    .where(eq(sharedGroupMembers.id, params.memberId))
    .get();
  if (!member) {
    throw new Error('Participante não encontrado.');
  }

  const nextName = member.isOwner
    ? 'Eu'
    : (params.name?.trim() || member.name);

  db.update(sharedGroupMembers)
    .set({
      name: nextName,
      alias:
        params.alias !== undefined
          ? (params.alias?.trim() ? params.alias.trim() : null)
          : member.alias,
      color: params.color || member.color,
    })
    .where(eq(sharedGroupMembers.id, member.id))
    .run();
}

/**
 * Saves custom percentage splits for active participants in a shared group, recording a period-anchored
 * snapshot so all bills in `(year, month)` and subsequent months reflect the updated percentages while
 * preserving earlier historical months.
 */
export function updateSharedGroupPercentages(params: {
  groupId: string;
  percentages: Record<string, number>;
  year?: number;
  month?: number;
  effectiveFrom?: number;
}): void {
  const group = db
    .select()
    .from(sharedGroups)
    .where(eq(sharedGroups.id, params.groupId))
    .get();
  if (!group) {
    throw new Error('Grupo não encontrado.');
  }

  const allMembers = db
    .select()
    .from(sharedGroupMembers)
    .where(eq(sharedGroupMembers.groupId, params.groupId))
    .all();

  const activeMembers = allMembers.filter((m) => m.archivedAt == null);

  if (activeMembers.length === 0) return;

  let sum = 0;
  const cleanedSplits: Record<string, number> = {};
  for (const m of activeMembers) {
    const val = round2(Math.max(0, params.percentages[m.id] ?? 0));
    cleanedSplits[m.id] = val;
    sum += val;
  }

  if (Math.abs(sum - 100) > 0.1) {
    throw new Error(`A soma das porcentagens deve ser 100% (atual: ${round2(sum)}%).`);
  }

  const owner = activeMembers.find((m) => m.isOwner) ?? activeMembers[0];
  const diff = round2(100 - sum);
  if (Math.abs(diff) > 0) {
    cleanedSplits[owner.id] = round2(cleanedSplits[owner.id] + diff);
  }

  const now = Date.now();
  let snapshotTime = params.effectiveFrom;
  let replaceUntil: number | undefined;
  if (snapshotTime === undefined) {
    const today = new Date(now);
    const targetYear = params.year ?? today.getFullYear();
    const targetMonth = params.month ?? today.getMonth();
    const resolved = resolvePeriodEffectiveFrom(allMembers, targetYear, targetMonth, now);
    snapshotTime = resolved.effectiveFrom;
    replaceUntil = resolved.replaceUntil;
  }
  const nextHistory = appendSplitHistory(
    group.splitHistoryJson,
    cleanedSplits,
    snapshotTime,
    replaceUntil
  );

  expo.withTransactionSync(() => {
    for (const m of activeMembers) {
      db.update(sharedGroupMembers)
        .set({ percentage: cleanedSplits[m.id] })
        .where(eq(sharedGroupMembers.id, m.id))
        .run();
    }

    db.update(sharedGroups)
      .set({ splitHistoryJson: nextHistory, updatedAt: now })
      .where(eq(sharedGroups.id, params.groupId))
      .run();

    syncConsolidatedTransactionsForGroup(params.groupId);
  });
}

/**
 * Archives a participant with `archivedAt = Date.now()`, preserving retroactive transactions/splits
 * up to `archivedAt`, ignoring future transactions after `archivedAt`, and rebalancing active percentages.
 */
export function archiveSharedGroupMember(memberId: string): void {
  const member = db
    .select()
    .from(sharedGroupMembers)
    .where(eq(sharedGroupMembers.id, memberId))
    .get();

  if (!member) {
    throw new Error('Participante não encontrado.');
  }
  if (member.isOwner) {
    throw new Error('O participante principal ("Eu") não pode ser arquivado.');
  }
  if (member.archivedAt != null) {
    return;
  }

  const group = db
    .select()
    .from(sharedGroups)
    .where(eq(sharedGroups.id, member.groupId))
    .get();
  if (!group) {
    throw new Error('Grupo não encontrado.');
  }

  const allMembers = db
    .select()
    .from(sharedGroupMembers)
    .where(eq(sharedGroupMembers.groupId, member.groupId))
    .all();

  const remainingActive = allMembers.filter(
    (m) => m.archivedAt == null && m.id !== member.id
  );
  const owner = remainingActive.find((m) => m.isOwner);
  const archivedAt = Date.now();
  const nextSplits = computeEqualPercentages(
    remainingActive.map((m) => m.id),
    owner?.id
  );
  const nextHistory = appendSplitHistory(group.splitHistoryJson, nextSplits, archivedAt);

  expo.withTransactionSync(() => {
    db.update(sharedGroupMembers)
      .set({ archivedAt, percentage: 0 })
      .where(eq(sharedGroupMembers.id, member.id))
      .run();

    for (const active of remainingActive) {
      db.update(sharedGroupMembers)
        .set({ percentage: nextSplits[active.id] })
        .where(eq(sharedGroupMembers.id, active.id))
        .run();
    }

    db.update(sharedGroups)
      .set({ splitHistoryJson: nextHistory, updatedAt: archivedAt })
      .where(eq(sharedGroups.id, member.groupId))
      .run();

    syncConsolidatedTransactionsForGroup(member.groupId);
  });
}

/**
 * Archives an entire shared group (`isActive = false`, saving the timestamp in `updatedAt`) without
 * deleting any records: marks future unpaid auto-consolidated occurrences (`(dueDate ?? date) > archivedAt`)
 * as `Cancelled` and detaches future unpaid occurrences of manually linked user recurring series.
 */
export function archiveSharedGroup(groupId: string): void {
  const group = db.select().from(sharedGroups).where(eq(sharedGroups.id, groupId)).get();
  if (!group) {
    throw new Error('Grupo compartilhado não encontrado.');
  }

  const archivedAt = Date.now();

  expo.withTransactionSync(() => {
    db.update(sharedGroups)
      .set({ isActive: false, updatedAt: archivedAt })
      .where(eq(sharedGroups.id, groupId))
      .run();

    const allConsolidated = db
      .select()
      .from(transactions)
      .where(eq(transactions.consolidatedSharedGroupId, groupId))
      .all();

    const futureUnpaid = allConsolidated.filter(
      (o) =>
        o.status !== TransactionStatusEnum.Paid &&
        (o.dueDate ?? o.date) > archivedAt
    );

    const autoFutureUnpaidIds = futureUnpaid
      .filter((o) => o.notes === AUTO_CONSOLIDATED_NOTE)
      .map((o) => o.id);
    const manualFutureUnpaidIds = futureUnpaid
      .filter((o) => o.notes !== AUTO_CONSOLIDATED_NOTE)
      .map((o) => o.id);

    if (autoFutureUnpaidIds.length > 0) {
      db.update(transactions)
        .set({
          status: TransactionStatusEnum.Cancelled,
          updatedAt: archivedAt,
        })
        .where(inArray(transactions.id, autoFutureUnpaidIds))
        .run();
    }

    if (manualFutureUnpaidIds.length > 0) {
      db.update(transactions)
        .set({
          consolidatedSharedGroupId: null,
          consolidatedPeriod: null,
          updatedAt: archivedAt,
        })
        .where(inArray(transactions.id, manualFutureUnpaidIds))
        .run();
    }

    const linkedSeriesList = db
      .select()
      .from(transactionGroups)
      .where(eq(transactionGroups.consolidatedSharedGroupId, groupId))
      .all();

    for (const series of linkedSeriesList) {
      const isAutoSeries = allConsolidated.some(
        (o) =>
          o.transactionGroupId === series.id && o.notes === AUTO_CONSOLIDATED_NOTE
      );
      if (isAutoSeries) {
        db.update(transactionGroups)
          .set({ isActive: false })
          .where(eq(transactionGroups.id, series.id))
          .run();
      } else {
        db.update(transactionGroups)
          .set({ consolidatedSharedGroupId: null })
          .where(eq(transactionGroups.id, series.id))
          .run();
      }
    }

    db.update(transactionGroups)
      .set({ isActive: false })
      .where(eq(transactionGroups.sharedGroupId, groupId))
      .run();
  });
}

/**
 * Resolves the owner ("Eu") member of a shared group.
 */
export function getSharedGroupOwnerMember(groupId: string): SharedGroupMember | null {
  return (
    db
      .select()
      .from(sharedGroupMembers)
      .where(
        and(
          eq(sharedGroupMembers.groupId, groupId),
          eq(sharedGroupMembers.isOwner, true)
        )
      )
      .get() ?? null
  );
}
