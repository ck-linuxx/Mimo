import { TransactionStatusEnum, TransactionTypeEnum } from 'types';
import type {
  MemberMonthlySummary,
  SettlementTransfer,
  SharedGroup,
  SharedGroupMember,
  SharedGroupMonthlyResult,
  Transaction,
} from 'types';
import { getMonthRange } from 'utils/calendar';
import { isMemberActiveAt } from './members';
import { formatPeriodKey } from './periods';
import { round2 } from 'utils/number';
import { getSplitsAtDate, parseSplitHistory } from './splits';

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
      ? round2(
          displaySplits[member.id] ??
            (isMemberActiveAt(member, monthStart)
              ? (getSplitsAtDate(history, members, monthStart)[member.id] ?? 0)
              : 0)
        )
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
