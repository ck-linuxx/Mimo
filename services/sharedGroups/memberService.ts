import { and, eq } from 'drizzle-orm';
import { db, expo } from 'db/client';
import { sharedGroupMembers, sharedGroups, type SharedGroupMember } from 'db/schema';
import { generateId } from 'utils/generateId';
import { pickNextMemberColor } from 'utils/sharedGroups/members';
import { round2 } from 'utils/number';
import { appendSplitHistory, computeEqualPercentages } from 'utils/sharedGroups/splits';
import { syncConsolidatedTransactionsForGroup } from './consolidationService';
import { resolvePeriodEffectiveFrom } from './periodHelpers';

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

  const nextName = member.isOwner ? 'Eu' : params.name?.trim() || member.name;

  db.update(sharedGroupMembers)
    .set({
      name: nextName,
      alias:
        params.alias !== undefined
          ? params.alias?.trim()
            ? params.alias.trim()
            : null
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
