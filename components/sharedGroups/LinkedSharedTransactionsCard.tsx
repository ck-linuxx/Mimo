import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { asc, eq } from 'drizzle-orm';
import { db } from 'db/client';
import { sharedGroupMembers, sharedGroups, transactions } from 'db/schema';
import { PaginatedList } from 'components/PaginatedList';
import { LinkedTransactionRow } from 'components/sharedGroups/LinkedTransactionRow';
import { LinkedTransfersList } from 'components/sharedGroups/LinkedTransfersList';
import { SharedGroupSummaryRow } from 'components/sharedGroups/SharedGroupSummaryRow';
import { useSharedGroupTransactionsPaginated } from 'hooks/sharedGroups/useSharedGroupTransactionsPaginated';
import { formatCurrency } from 'utils/formatCurrency';
import { parsePeriodKey } from 'utils/sharedGroups/periods';
import { calculateMonthlyGroupSummary } from 'utils/sharedGroups/summary';

interface LinkedSharedTransactionsCardProps {
  sharedGroupId: string;
  consolidatedPeriod: string | null;
  fallbackDate: number;
}

/**
 * Displays the paginated list of shared group bills and member settlement summary
 * inside `TransactionDetailsModal` for a consolidated main-list transaction.
 */
export function LinkedSharedTransactionsCard({
  sharedGroupId,
  consolidatedPeriod,
  fallbackDate,
}: LinkedSharedTransactionsCardProps) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(3);

  const period = useMemo(() => {
    if (consolidatedPeriod) {
      const parsed = parsePeriodKey(consolidatedPeriod);
      if (parsed) return parsed;
    }
    const d = new Date(fallbackDate);
    return { year: d.getFullYear(), month: d.getMonth() };
  }, [consolidatedPeriod, fallbackDate]);

  const { data: paginatedItems, totalCount } = useSharedGroupTransactionsPaginated(
    sharedGroupId,
    period.year,
    period.month,
    page,
    pageSize
  );

  const summaryInfo = useMemo(() => {
    const group = db
      .select()
      .from(sharedGroups)
      .where(eq(sharedGroups.id, sharedGroupId))
      .get();
    if (!group) return null;

    const members = db
      .select()
      .from(sharedGroupMembers)
      .where(eq(sharedGroupMembers.groupId, sharedGroupId))
      .orderBy(asc(sharedGroupMembers.createdAt))
      .all();

    const groupTxs = db
      .select({
        amount: transactions.amount,
        type: transactions.type,
        date: transactions.date,
        status: transactions.status,
        sharedMemberId: transactions.sharedMemberId,
      })
      .from(transactions)
      .where(eq(transactions.sharedGroupId, sharedGroupId))
      .all();

    const monthly = calculateMonthlyGroupSummary({
      year: period.year,
      month: period.month,
      group,
      members,
      transactions: groupTxs,
    });

    return { group, monthly };
  }, [sharedGroupId, period.year, period.month]);

  return (
    <View className="overflow-hidden rounded-2xl border border-light-border-color bg-light-card-background dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="flex-row items-center justify-between border-b border-light-border-color bg-light-background/80 px-4 py-3 dark:border-dark-border-color dark:bg-dark-background/80">
        <View className="mr-2 flex-1">
          <Text className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
            Contas do Rateio ({summaryInfo?.group.name ?? 'Grupo'})
          </Text>
          {summaryInfo && (
            <Text className="mt-0.5 text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
              Total do grupo: {formatCurrency(summaryInfo.monthly.totalAmount)} · Sua cota:{' '}
              {formatCurrency(summaryInfo.monthly.ownerQuotaAmount)}
            </Text>
          )}
        </View>
        {summaryInfo && (
          <SharedGroupSummaryRow
            variant="signed"
            totalAmount={summaryInfo.monthly.totalAmount}
            ownerQuotaAmount={summaryInfo.monthly.ownerQuotaAmount}
          />
        )}
      </View>

      {summaryInfo && (
        <LinkedTransfersList transfers={summaryInfo.monthly.transfers} />
      )}

      <PaginatedList
        data={paginatedItems}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        pageSizeOptions={[3, 5, 10]}
        estimatedItemHeight={76}
        emptyIcon="users"
        emptyText="Nenhuma conta compartilhada neste mês"
        renderItem={(tx) => <LinkedTransactionRow key={tx.id} transaction={tx} />}
      />
    </View>
  );
}
