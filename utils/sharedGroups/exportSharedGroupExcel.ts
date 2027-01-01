import { and, asc, eq, gte, inArray, lte, ne } from 'drizzle-orm';
import { db } from 'db/client';
import {
  categories,
  sharedGroupMembers,
  sharedGroups,
  transactionGroups,
  transactions,
} from 'db/schema';
import { TransactionStatusEnum } from 'types';
import { getYearDateRange } from 'utils/sharedGroups/periods';
import { isMemberActiveAt } from 'utils/sharedGroups/members';
import {
  buildSharedGroupWorkbook,
  shareWorkbookFile,
  slugifyFileName,
} from 'utils/sharedGroups/export/buildWorkbook';

/**
 * Exports all valid shared group transactions within `[startYear .. endYear]` into a styled `.xlsx`
 * workbook with 1 worksheet per year, 12 month columns, per-person colored calculation blocks,
 * monthly transfer instructions, an explanatory legend, and launches the native OS Share Sheet.
 */
export async function exportSharedGroupExcel(params: {
  groupId: string;
  startYear: number;
  endYear: number;
  onBeforeShare?: () => void | Promise<void>;
}): Promise<{ fileName: string; yearCount: number; transactionCount: number }> {
  const { groupId, startYear, endYear, onBeforeShare } = params;
  if (startYear > endYear) {
    throw new Error('O ano inicial não pode ser maior que o ano final.');
  }

  const group = db.select().from(sharedGroups).where(eq(sharedGroups.id, groupId)).get();
  if (!group) {
    throw new Error('Grupo compartilhado não encontrado.');
  }

  const members = db
    .select()
    .from(sharedGroupMembers)
    .where(eq(sharedGroupMembers.groupId, groupId))
    .orderBy(asc(sharedGroupMembers.createdAt))
    .all();

  const membersMap = new Map(members.map((m) => [m.id, m]));
  const allCats = db.select().from(categories).all();
  const categoriesMap = new Map(allCats.map((c) => [c.id, c]));

  const { start: rangeStartTs } = getYearDateRange(startYear);
  const { end: rangeEndTs } = getYearDateRange(endYear);

  const rawTxs = db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.sharedGroupId, groupId),
        ne(transactions.status, TransactionStatusEnum.Cancelled),
        gte(transactions.date, rangeStartTs),
        lte(transactions.date, rangeEndTs)
      )
    )
    .orderBy(asc(transactions.date))
    .all();

  const referencedTxGroupIds = Array.from(
    new Set(
      rawTxs
        .map((t) => t.transactionGroupId)
        .filter((gid): gid is string => Boolean(gid))
    )
  );
  const relevantTxGroups =
    referencedTxGroupIds.length > 0
      ? db
          .select()
          .from(transactionGroups)
          .where(inArray(transactionGroups.id, referencedTxGroupIds))
          .all()
      : [];
  const txGroupsMap = new Map(relevantTxGroups.map((g) => [g.id, g]));

  const validRangeTxs = rawTxs.filter((tx) => {
    if (!tx.sharedMemberId) return true;
    const member = membersMap.get(tx.sharedMemberId);
    if (!member) return false;
    return isMemberActiveAt(member, tx.date);
  });

  const { workbook, yearCount } = buildSharedGroupWorkbook({
    group,
    members,
    validRangeTxs,
    membersMap,
    categoriesMap,
    txGroupsMap,
    startYear,
    endYear,
  });

  const slug = slugifyFileName(group.name);
  const yearSuffix = startYear === endYear ? `${startYear}` : `${startYear}-${endYear}`;
  const fileName = `rateio-${slug}-${yearSuffix}.xlsx`;

  await shareWorkbookFile({
    workbook,
    fileName,
    groupName: group.name,
    onBeforeShare,
  });

  return {
    fileName,
    yearCount,
    transactionCount: validRangeTxs.length,
  };
}
