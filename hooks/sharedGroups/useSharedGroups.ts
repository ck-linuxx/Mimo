import { useCallback, useMemo, useState } from 'react';
import { and, asc, eq, gte, inArray, lte, ne } from 'drizzle-orm';
import { db } from 'db/client';
import { sharedGroupMembers, sharedGroups, transactions } from 'db/schema';
import { TransactionStatusEnum } from 'types';
import type { SharedGroup, SharedGroupMember } from 'types';
import { getMonthRange } from 'utils/calendar';
import { calculateMonthlyGroupSummary } from 'utils/sharedGroups/sharedCalculations';

export interface SharedGroupOverviewItem {
  group: SharedGroup;
  members: SharedGroupMember[];
  activeMembers: SharedGroupMember[];
  currentMonthTotal: number;
  currentMonthOwnerQuota: number;
  currentMonthEffectivePercentages: Record<string, number>;
}

interface UseSharedGroupsResult {
  data: SharedGroupOverviewItem[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Queries all active shared groups with their members and current-month summary figures.
 */
export function useSharedGroups(): UseSharedGroupsResult {
  const [refreshKey, setRefreshKey] = useState(0);

  const refetch = useCallback(() => setRefreshKey((k) => k + 1), []);

  const result = useMemo(() => {
    void refreshKey;
    try {
      const groups = db
        .select()
        .from(sharedGroups)
        .where(eq(sharedGroups.isActive, true))
        .orderBy(asc(sharedGroups.createdAt))
        .all();

      if (groups.length === 0) {
        return { data: [] as SharedGroupOverviewItem[], error: null as string | null };
      }

      const groupIds = groups.map((g) => g.id);

      const allMembers = db
        .select()
        .from(sharedGroupMembers)
        .where(inArray(sharedGroupMembers.groupId, groupIds))
        .orderBy(asc(sharedGroupMembers.createdAt))
        .all();

      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const { start: monthStart, end: monthEnd } = getMonthRange(year, month);

      const monthTxs = db
        .select({
          sharedGroupId: transactions.sharedGroupId,
          amount: transactions.amount,
          type: transactions.type,
          date: transactions.date,
          status: transactions.status,
          sharedMemberId: transactions.sharedMemberId,
        })
        .from(transactions)
        .where(
          and(
            inArray(transactions.sharedGroupId, groupIds),
            ne(transactions.status, TransactionStatusEnum.Cancelled),
            gte(transactions.date, monthStart),
            lte(transactions.date, monthEnd)
          )
        )
        .all();

      const membersByGroup = new Map<string, SharedGroupMember[]>();
      for (const m of allMembers) {
        const bucket = membersByGroup.get(m.groupId);
        if (bucket) {
          bucket.push(m);
        } else {
          membersByGroup.set(m.groupId, [m]);
        }
      }

      const txsByGroup = new Map<string, typeof monthTxs>();
      for (const tx of monthTxs) {
        if (!tx.sharedGroupId) continue;
        const bucket = txsByGroup.get(tx.sharedGroupId);
        if (bucket) {
          bucket.push(tx);
        } else {
          txsByGroup.set(tx.sharedGroupId, [tx]);
        }
      }

      const items: SharedGroupOverviewItem[] = groups.map((group) => {
        const members = membersByGroup.get(group.id) ?? [];
        const activeMembers = members.filter((m) => m.archivedAt == null);
        const groupTxs = txsByGroup.get(group.id) ?? [];

        const summary = calculateMonthlyGroupSummary({
          year,
          month,
          group,
          members,
          transactions: groupTxs,
        });

        const effectivePctMap: Record<string, number> = {};
        for (const ms of summary.memberSummaries) {
          if (ms.isActiveInMonth) {
            effectivePctMap[ms.member.id] = ms.effectivePercentage;
          }
        }

        return {
          group,
          members,
          activeMembers,
          currentMonthTotal: summary.totalAmount,
          currentMonthOwnerQuota: summary.ownerQuotaAmount,
          currentMonthEffectivePercentages: effectivePctMap,
        };
      });

      return { data: items, error: null as string | null };
    } catch (e) {
      return {
        data: [] as SharedGroupOverviewItem[],
        error: e instanceof Error ? e.message : 'Erro ao carregar grupos compartilhados',
      };
    }
  }, [refreshKey]);

  return {
    data: result.data,
    loading: false,
    error: result.error,
    refetch,
  };
}
