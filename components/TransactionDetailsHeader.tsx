import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { ActionButton } from 'components/ActionButton';
import { formatCurrency } from 'utils/formatCurrency';
import type { TransactionWithCategory } from 'types';

interface TransactionDetailsHeaderProps {
  transaction: TransactionWithCategory;
  isIncome: boolean;
  isPaid: boolean;
  onEdit: () => void;
  onClose: () => void;
}

/**
 * Top hero summary card for TransactionDetailsModal with edit/close actions,
 * category icon, description, formatted amount, and status pill.
 */
export function TransactionDetailsHeader({
  transaction,
  isIncome,
  isPaid,
  onEdit,
  onClose,
}: TransactionDetailsHeaderProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const catColor = transaction.category?.color ?? colors.primaryGold;
  const catIcon = (transaction.category?.icon ?? 'tag') as React.ComponentProps<
    typeof Feather
  >['name'];

  return (
    <View
      className={
        isIncome
          ? 'mx-4 mt-4 rounded-2xl bg-light-income-color/15 p-4 dark:bg-dark-income-color/15'
          : 'mx-4 mt-4 rounded-2xl bg-light-expense-color/15 p-4 dark:bg-dark-expense-color/15'
      }>
      <View className="mb-5 flex-row items-center justify-between">
        <ActionButton icon="edit-2" onPress={onEdit} />
        <ActionButton icon="x" onPress={onClose} />
      </View>

      <View className="items-center">
        <View className="mb-2 w-full flex-row items-center justify-center px-2">
          <View
            className="mr-3 h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: catColor + '30' }}>
            <Feather name={catIcon} size={22} color={catColor} />
          </View>
          <View className="min-w-0 shrink">
            <Text
              className="text-xs text-light-text-secondary dark:text-dark-text-secondary"
              numberOfLines={1}>
              {transaction.category?.name ?? 'Sem categoria'}
            </Text>
            <Text
              className="text-base font-bold text-light-text-primary dark:text-dark-text-primary"
              numberOfLines={2}>
              {transaction.description}
            </Text>
          </View>
        </View>

        <Text
          className={
            isIncome
              ? 'mt-1 text-4xl font-bold text-light-income-color dark:text-dark-income-color'
              : 'mt-1 text-4xl font-bold text-light-expense-color dark:text-dark-expense-color'
          }>
          {isIncome ? '+' : '-'} {formatCurrency(transaction.amount)}
        </Text>

        <View
          className={
            isPaid
              ? 'mt-3 flex-row items-center gap-2 rounded-full bg-light-income-color/20 px-4 py-1.5 dark:bg-dark-income-color/20'
              : 'mt-3 flex-row items-center gap-2 rounded-full bg-light-expense-color/20 px-4 py-1.5 dark:bg-dark-expense-color/20'
          }>
          <View
            className={
              isPaid
                ? 'h-2 w-2 rounded-full bg-light-income-color dark:bg-dark-income-color'
                : 'h-2 w-2 rounded-full bg-light-expense-color dark:bg-dark-expense-color'
            }
          />
          <Text
            className={
              isPaid
                ? 'text-[13px] font-semibold text-light-income-color dark:text-dark-income-color'
                : 'text-[13px] font-semibold text-light-expense-color dark:text-dark-expense-color'
            }>
            {isPaid ? 'Pago' : 'Pendente'}
          </Text>
        </View>
      </View>
    </View>
  );
}
