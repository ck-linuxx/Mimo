import { TransactionStatusEnum, TransactionTypeEnum } from 'types';
import type {
  MemberMonthlySummary,
  SettlementTransfer,
  SharedGroup,
  SharedGroupMember,
  SharedGroupMonthlyResult,
  SplitHistoryEntry,
  Transaction,
} from 'types';
import { PRESET_COLORS } from 'utils/categoryConstants';
import { getMonthRange } from 'utils/calendar';

/**
 * Rounds a monetary or percentage value to 2 decimal places avoiding floating-point drift.
 */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Picks the next unused color from `PRESET_COLORS`, cycling when all are used.
 */
export function pickNextMemberColor(usedColors: string[]): string {
  const normalizedUsed = new Set(usedColors.map((c) => c.toUpperCase()));
  for (const color of PRESET_COLORS) {
    if (!normalizedUsed.has(color.toUpperCase())) {
      return color;
    }
  }
  return PRESET_COLORS[usedColors.length % PRESET_COLORS.length];
}

/**
 * Formats a participant's display label depending on context:
 * - `'app'`: shows `"<Alias> (Eu)"` for the owner when alias is set, otherwise `"Eu"`.
 * - `'export'`: shows `"<Alias>"` for the owner when alias is set, preventing ambiguity in shared spreadsheets.
 */
export function getMemberDisplayName(
  member: Pick<SharedGroupMember, 'name' | 'alias' | 'isOwner'>,
  mode: 'app' | 'export' = 'app'
): string {
  if (member.isOwner) {
    const cleanAlias = member.alias?.trim();
    if (mode === 'export') {
      if (cleanAlias) return cleanAlias;
      const cleanName = member.name.trim();
      return cleanName || 'Eu';
    }
    return cleanAlias ? `${cleanAlias} (Eu)` : 'Eu';
  }
  return member.name.trim() || 'Participante';
}

/**
 * Formats a year and 0-indexed month into `'YYYY-MM'`.
 */
export function formatPeriodKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

/**
 * Parses a `'YYYY-MM'` period key back into `{ year, month }` (0-indexed month).
 */
export function parsePeriodKey(periodKey: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(periodKey.trim());
  if (!match) return null;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  if (Number.isNaN(year) || Number.isNaN(month) || month < 0 || month > 11) return null;
  return { year, month };
}

/**
 * Distributes 100.00% equally across the given member IDs, assigning residual cents to `ownerId`.
 */
export function computeEqualPercentages(
  memberIds: string[],
  ownerId?: string
): Record<string, number> {
  const count = memberIds.length;
  if (count === 0) return {};
  const baseBasisPoints = Math.floor(10000 / count);
  const remainder = 10000 - baseBasisPoints * count;
  const residualTarget = ownerId && memberIds.includes(ownerId) ? ownerId : memberIds[0];

  const result: Record<string, number> = {};
  for (const id of memberIds) {
    const bp = baseBasisPoints + (id === residualTarget ? remainder : 0);
    result[id] = bp / 100;
  }
  return result;
}

/**
 * Parses `splitHistoryJson` safely and sorts snapshots ascending by `effectiveFrom`.
 */
export function parseSplitHistory(rawJson: string | null | undefined): SplitHistoryEntry[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid: SplitHistoryEntry[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        'effectiveFrom' in item &&
        'splits' in item &&
        typeof (item as { effectiveFrom: unknown }).effectiveFrom === 'number' &&
        typeof (item as { splits: unknown }).splits === 'object' &&
        (item as { splits: unknown }).splits !== null
      ) {
        valid.push({
          effectiveFrom: (item as { effectiveFrom: number }).effectiveFrom,
          splits: (item as { splits: Record<string, number> }).splits,
        });
      }
    }
    return valid.sort((a, b) => a.effectiveFrom - b.effectiveFrom);
  } catch {
    return [];
  }
}

/**
 * Appends or updates a percentage split snapshot in the JSON history.
 * When `replaceUntil` is provided, existing entries within `[effectiveFrom, replaceUntil]`
 * are replaced so adjusting splits for a period cleanly updates that period without leaving
 * stale intra-period snapshots.
 */
export function appendSplitHistory(
  existingJson: string | null | undefined,
  splits: Record<string, number>,
  effectiveFrom: number = Date.now(),
  replaceUntil?: number
): string {
  const upperBound = replaceUntil ?? effectiveFrom;
  const history = parseSplitHistory(existingJson).filter(
    (entry) => entry.effectiveFrom < effectiveFrom || entry.effectiveFrom > upperBound
  );
  history.push({ effectiveFrom, splits });
  history.sort((a, b) => a.effectiveFrom - b.effectiveFrom);
  return JSON.stringify(history);
}

/**
 * Determines whether a member was active at `dateTs`.
 * Once archived, transactions up to `archivedAt` remain valid; transactions after `archivedAt` are ignored.
 */
export function isMemberActiveAt(
  member: Pick<SharedGroupMember, 'archivedAt'>,
  dateTs: number
): boolean {
  return member.archivedAt == null || dateTs <= member.archivedAt;
}

/**
 * Resolves the normalized percentage splits (summing to 100) effective at `dateTs`
 * among members active at that timestamp, preserving retroactive history.
 */
export function getSplitsAtDate(
  history: SplitHistoryEntry[],
  members: SharedGroupMember[],
  dateTs: number
): Record<string, number> {
  const activeMembers = members.filter((m) => isMemberActiveAt(m, dateTs));
  if (activeMembers.length === 0) return {};

  const owner = activeMembers.find((m) => m.isOwner);

  let chosenEntry: SplitHistoryEntry | null = null;
  for (const entry of history) {
    if (entry.effectiveFrom <= dateTs) {
      chosenEntry = entry;
    } else {
      break;
    }
  }
  if (!chosenEntry && history.length > 0) {
    chosenEntry = history[0];
  }

  if (!chosenEntry) {
    const rawSum = activeMembers.reduce((acc, m) => acc + Math.max(0, m.percentage), 0);
    if (rawSum > 0) {
      const normalized: Record<string, number> = {};
      for (const m of activeMembers) {
        normalized[m.id] = (Math.max(0, m.percentage) / rawSum) * 100;
      }
      return normalized;
    }
    return computeEqualPercentages(
      activeMembers.map((m) => m.id),
      owner?.id
    );
  }

  let activeWeightSum = 0;
  for (const m of activeMembers) {
    const pct = chosenEntry.splits[m.id];
    if (typeof pct === 'number' && pct > 0) {
      activeWeightSum += pct;
    }
  }

  if (activeWeightSum <= 0) {
    return computeEqualPercentages(
      activeMembers.map((m) => m.id),
      owner?.id
    );
  }

  const normalized: Record<string, number> = {};
  for (const m of activeMembers) {
    const pct = chosenEntry.splits[m.id];
    normalized[m.id] = typeof pct === 'number' && pct > 0 ? (pct / activeWeightSum) * 100 : 0;
  }
  return normalized;
}

/**
 * Filters a group's transactions for `(year, month)` enforcing non-cancelled status
 * and the `archivedAt` cutoff rule for the assigned member.
 */
export function filterValidSharedTransactionsForMonth<
  T extends Pick<Transaction, 'date' | 'status' | 'sharedMemberId'>,
>(items: T[], members: SharedGroupMember[], year: number, month: number): T[] {
  const { start: monthStart, end: monthEnd } = getMonthRange(year, month);
  const memberMap = new Map(members.map((m) => [m.id, m]));

  return items.filter((tx) => {
    if (tx.status === TransactionStatusEnum.Cancelled) return false;
    if (tx.date < monthStart || tx.date > monthEnd) return false;
    if (!tx.sharedMemberId) return true;
    const member = memberMap.get(tx.sharedMemberId);
    if (!member) return false;
    return isMemberActiveAt(member, tx.date);
  });
}

/**
 * Computes greedy min-cash-flow settlement transfers from member net balances (`paid - quota`).
 */
export function computeSettlementTransfers(
  memberSummaries: MemberMonthlySummary[]
): SettlementTransfer[] {
  const debtors = memberSummaries
    .filter((s) => s.netBalance < -0.009)
    .map((s) => ({ member: s.member, remaining: round2(-s.netBalance) }))
    .sort((a, b) => b.remaining - a.remaining);

  const creditors = memberSummaries
    .filter((s) => s.netBalance > 0.009)
    .map((s) => ({ member: s.member, remaining: round2(s.netBalance) }))
    .sort((a, b) => b.remaining - a.remaining);

  const transfers: SettlementTransfer[] = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];
    const amount = round2(Math.min(debtor.remaining, creditor.remaining));

    if (amount >= 0.01) {
      transfers.push({
        fromMember: debtor.member,
        toMember: creditor.member,
        amount,
      });
    }

    debtor.remaining = round2(debtor.remaining - amount);
    creditor.remaining = round2(creditor.remaining - amount);

    if (debtor.remaining < 0.01) dIdx += 1;
    if (creditor.remaining < 0.01) cIdx += 1;
  }

  return transfers;
}

/**
 * Calculates the complete monthly financial summary, member balances, and settlement transfers
 * for a shared group in `(year, month)`.
 */
export function calculateMonthlyGroupSummary(params: {
  year: number;
  month: number;
  group: Pick<SharedGroup, 'splitHistoryJson'>;
  members: SharedGroupMember[];
  transactions: Pick<
    Transaction,
    'amount' | 'type' | 'date' | 'status' | 'sharedMemberId'
  >[];
}): SharedGroupMonthlyResult {
  const { year, month, group, members, transactions } = params;
  const periodKey = formatPeriodKey(year, month);
  const { start: monthStart, end: monthEnd } = getMonthRange(year, month);

  const history = parseSplitHistory(group.splitHistoryJson);
  const validTxs = filterValidSharedTransactionsForMonth(transactions, members, year, month);

  const ownerMember = members.find((m) => m.isOwner);
  const paidByMember = new Map<string, number>();
  const quotaByMember = new Map<string, number>();
  for (const m of members) {
    paidByMember.set(m.id, 0);
    quotaByMember.set(m.id, 0);
  }

  let totalAmount = 0;

  for (const tx of validTxs) {
    const signedAmount = tx.type === TransactionTypeEnum.Income ? -tx.amount : tx.amount;
    totalAmount += signedAmount;

    const effectivePayerId =
      tx.sharedMemberId && paidByMember.has(tx.sharedMemberId)
        ? tx.sharedMemberId
        : ownerMember?.id;

    if (effectivePayerId && paidByMember.has(effectivePayerId)) {
      paidByMember.set(
        effectivePayerId,
        (paidByMember.get(effectivePayerId) ?? 0) + signedAmount
      );
    }

    const splits = getSplitsAtDate(history, members, tx.date);
    for (const [memberId, pct] of Object.entries(splits)) {
      if (pct > 0 && quotaByMember.has(memberId)) {
        quotaByMember.set(
          memberId,
          (quotaByMember.get(memberId) ?? 0) + (signedAmount * pct) / 100
        );
      }
    }
  }

  const clampedNow = Math.min(monthEnd, Math.max(monthStart, Date.now()));
  const maxTxInMonth =
    validTxs.length > 0 ? Math.max(...validTxs.map((t) => t.date)) : monthStart;
  const referenceDateForDisplay = Math.min(
    monthEnd,
    Math.max(clampedNow, maxTxInMonth)
  );
  const displaySplits = getSplitsAtDate(history, members, referenceDateForDisplay);

  const memberSummaries: MemberMonthlySummary[] = members.map((member) => {
    const isActiveInMonth = member.archivedAt == null || member.archivedAt >= monthStart;
    const paidAmount = round2(paidByMember.get(member.id) ?? 0);
    const quotaAmount = round2(quotaByMember.get(member.id) ?? 0);
    const netBalance = round2(paidAmount - quotaAmount);
    const effectivePercentage = isActiveInMonth
      ? round2(displaySplits[member.id] ?? (isMemberActiveAt(member, monthStart) ? (getSplitsAtDate(history, members, monthStart)[member.id] ?? 0) : 0))
      : 0;

    return {
      member,
      isActiveInMonth,
      effectivePercentage,
      paidAmount,
      quotaAmount,
      netBalance,
    };
  });

  const transfers = computeSettlementTransfers(memberSummaries);
  const ownerSummary = memberSummaries.find((s) => s.member.isOwner);

  return {
    year,
    month,
    periodKey,
    totalAmount: round2(totalAmount),
    ownerQuotaAmount: round2(ownerSummary?.quotaAmount ?? 0),
    ownerNetBalance: round2(ownerSummary?.netBalance ?? 0),
    memberSummaries,
    transfers,
  };
}
