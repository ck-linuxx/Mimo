import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import {
  TransactionStatusEnum,
  TransactionTypeEnum,
  type TransactionWithCategory,
} from 'types';
import { MemberColorDot } from 'components/sharedGroups/MemberAvatar';
import { formatShortDatePtBR } from 'utils/calendar';
import { formatCurrency } from 'utils/formatCurrency';
import { getMemberDisplayName } from 'utils/sharedGroups/members';

interface LinkedTransactionRowProps {
  transaction: TransactionWithCategory;
}

/**
 * Row displaying a single shared group bill inside `LinkedSharedTransactionsCard`.
 */
export function LinkedTransactionRow({ transaction: tx }: LinkedTransactionRowProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const itemIsIncome = tx.type === TransactionTypeEnum.Income;
  const itemIsPaid = tx.status === TransactionStatusEnum.Paid;
  const catColor = tx.category?.color ?? colors.primaryGold;
  const catIcon = (tx.category?.icon ??
    'tag') as React.ComponentProps<typeof Feather>['name'];
  const memberColor = tx.sharedMember?.color ?? colors.primaryGold;
  const memberLabel = tx.sharedMember
    ? getMemberDisplayName(tx.sharedMember, 'app')
    : 'Grupo';

  return (
    <View className="flex-row items-center justify-between bg-light-card-background px-4 py-3.5 dark:bg-dark-card-background">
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
              <MemberColorDot color={memberColor} size="md" />
              <Text className="text-[11px] font-bold" style={{ color: memberColor }}>
                {memberLabel}
              </Text>
            </View>
            <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
              · {tx.category?.name ?? 'Sem categoria'} · {formatShortDatePtBR(tx.date)}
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
}
