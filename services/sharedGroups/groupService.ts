import { and, eq, inArray, ne } from 'drizzle-orm';
import { db, expo } from 'db/client';
import {
  sharedGroupMembers,
  sharedGroups,
  transactionGroups,
  transactions,
  type SharedGroup,
} from 'db/schema';
import { TransactionStatusEnum } from 'types';
import { PRESET_COLORS } from 'utils/categoryConstants';
import { generateId } from 'utils/generateId';
import { pickNextMemberColor } from 'utils/sharedGroups/members';
import { computeEqualPercentages } from 'utils/sharedGroups/splits';
import {
  AUTO_CONSOLIDATED_NOTE,
  resolveDefaultExpenseCategoryId,
  syncConsolidatedTransactionsForGroup,
} from './consolidationService';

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
          alias:
            input.ownerAlias !== undefined
              ? input.ownerAlias?.trim() || null
              : owner.alias,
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
          input.categoryId !== undefined
            ? (input.categoryId ?? null)
            : autoSeries.categoryId;
        const nextAccountId =
          input.accountId !== undefined
            ? (input.accountId ?? null)
            : autoSeries.accountId;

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
