import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { asc, eq } from 'drizzle-orm';
import { db } from 'db/client';
import { sharedGroupMembers, sharedGroups, transactions } from 'db/schema';
import { darkColors, lightColors, useTheme } from 'themes';
import { TransactionStatusEnum, TransactionTypeEnum } from 'types';
import { PaginatedList } from 'components/PaginatedList';
import { useSharedGroupTransactionsPaginated } from 'hooks/sharedGroups/useSharedGroupTransactionsPaginated';
import { formatCurrency } from 'utils/formatCurrency';
import {
  calculateMonthlyGroupSummary,
  getMemberDisplayName,
  parsePeriodKey,
} from 'utils/sharedGroups/sharedCalculations';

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
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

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
          <View className="items-end">
            <Text
              className={
                summaryInfo.monthly.ownerQuotaAmount < 0
                  ? 'text-base font-bold text-light-income-color dark:text-dark-income-color'
                  : 'text-base font-bold text-light-expense-color dark:text-dark-expense-color'
              }>
              {summaryInfo.monthly.ownerQuotaAmount < 0
                ? `+${formatCurrency(Math.abs(summaryInfo.monthly.ownerQuotaAmount))}`
                : `-${formatCurrency(summaryInfo.monthly.ownerQuotaAmount)}`}
            </Text>
            <Text className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
              Sua parte
            </Text>
          </View>
        )}
      </View>

      {summaryInfo && summaryInfo.monthly.transfers.length > 0 && (
        <View className="border-b border-light-border-color bg-light-primary-gold/10 px-4 py-2.5 dark:border-dark-border-color dark:bg-dark-primary-gold/10">
          <Text className="mb-1 text-[11px] font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
            Para quem enviar neste mês
          </Text>
          {summaryInfo.monthly.transfers.map((tr) => (
            <View
              key={`${tr.fromMember.id}-${tr.toMember.id}`}
              className="flex-row items-center justify-between py-0.5">
              <View className="flex-row items-center gap-1.5">
                <Text
                  className="text-xs font-bold"
                  style={{ color: tr.fromMember.color }}>
                  {getMemberDisplayName(tr.fromMember, 'app')}
                </Text>
                <Feather name="arrow-right" size={12} color={colors.textSecondary} />
                <Text
                  className="text-xs font-bold"
                  style={{ color: tr.toMember.color }}>
                  {getMemberDisplayName(tr.toMember, 'app')}
                </Text>
              </View>
              <Text className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary">
                {formatCurrency(tr.amount)}
              </Text>
            </View>
          ))}
        </View>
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
        renderItem={(tx) => {
          const itemIsIncome = tx.type === TransactionTypeEnum.Income;
          const itemIsPaid = tx.status === TransactionStatusEnum.Paid;
          const catColor = tx.category?.color ?? colors.primaryGold;
          const catIcon = (tx.category?.icon ??
            'tag') as React.ComponentProps<typeof Feather>['name'];
          const dateStr = new Date(tx.date).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
          });
          const memberColor = tx.sharedMember?.color ?? colors.primaryGold;
          const memberLabel = tx.sharedMember
            ? getMemberDisplayName(tx.sharedMember, 'app')
            : 'Grupo';

          return (
            <View
              key={tx.id}
              className="flex-row items-center justify-between bg-light-card-background px-4 py-3.5 dark:bg-dark-card-background">
              <View className="flex-1 flex-row items-center gap-3">
                <View
                  className="h-11 w-11 items-center justify-center rounded-xl"
                  style={{ backgroundColor: catColor + '20' }}>
                  <Feather name={catIcon} size={19} color={catColor} />
                </View>

                <View className="mr-2 flex-1">
                  <Text
                    className="text-[15px] font-semibold text-light-text-primary dark:text-dark-text-primary"
                    numberOfLines={1}>
                    {tx.description}
                  </Text>
                  <View className="mt-1 flex-row flex-wrap items-center gap-1.5">
                    <View
                      className="flex-row items-center gap-1 rounded-md px-1.5 py-0.5"
                      style={{ backgroundColor: memberColor + '22' }}>
                      <View
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: memberColor }}
                      />
                      <Text
                        className="text-[11px] font-bold"
                        style={{ color: memberColor }}>
                        {memberLabel}
                      </Text>
                    </View>
                    <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                      · {tx.category?.name ?? 'Sem categoria'} · {dateStr}
                    </Text>
                  </View>
                </View>
              </View>

              <View className="items-end gap-1.5">
                <Text
                  className={
                    itemIsIncome
                      ? 'text-[15px] font-bold text-light-income-color dark:text-dark-income-color'
                      : 'text-[15px] font-bold text-light-expense-color dark:text-dark-expense-color'
                  }>
                  {itemIsIncome ? '+' : '-'}
                  {formatCurrency(tx.amount)}
                </Text>
                <View
                  className={
                    itemIsPaid
                      ? 'rounded-full bg-light-income-color px-2.5 py-0.5 dark:bg-dark-income-color'
                      : 'rounded-full bg-light-expense-color px-2.5 py-0.5 dark:bg-dark-expense-color'
                  }>
                  <Text className="text-[11px] font-semibold text-white">
                    {itemIsPaid ? 'Pago' : 'Pendente'}
                  </Text>
                </View>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}
