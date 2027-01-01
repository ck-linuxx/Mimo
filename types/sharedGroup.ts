import type {
  SharedGroup,
  NewSharedGroup,
  SharedGroupMember,
  NewSharedGroupMember,
} from 'db/schema';

export type { SharedGroup, NewSharedGroup, SharedGroupMember, NewSharedGroupMember };

/**
 * Snapshot entry recording member split percentages effective from a given timestamp.
 */
export interface SplitHistoryEntry {
  effectiveFrom: number;
  splits: Record<string, number>;
}

/**
 * Computed monthly summary for a single participant in a shared group.
 */
export interface MemberMonthlySummary {
  member: SharedGroupMember;
  isActiveInMonth: boolean;
  effectivePercentage: number;
  paidAmount: number;
  quotaAmount: number;
  netBalance: number;
}

/**
 * Directed transfer instruction from a debtor member to a creditor member.
 */
export interface SettlementTransfer {
  fromMember: SharedGroupMember;
  toMember: SharedGroupMember;
  amount: number;
}

/**
 * Full monthly calculation summary for a shared group.
 */
export interface SharedGroupMonthlyResult {
  year: number;
  month: number;
  periodKey: string;
  totalAmount: number;
  ownerQuotaAmount: number;
  ownerNetBalance: number;
  memberSummaries: MemberMonthlySummary[];
  transfers: SettlementTransfer[];
}
