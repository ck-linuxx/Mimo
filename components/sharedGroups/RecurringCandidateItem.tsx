import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { TransactionStatusEnum, type TransactionWithCategory } from 'types';
import { formatShortDatePtBR } from 'utils/calendar';
import { formatCurrency } from 'utils/formatCurrency';

interface RecurringCandidateItemProps {
  transaction: TransactionWithCategory;
  isCurrentLinked: boolean;
  onSelect: () => void;
}

/**
 * Selectable row representing a recurring transaction candidate inside `SharedSettlementLinkModal`.
 */
export function RecurringCandidateItem({
  transaction: tx,
  isCurrentLinked,
  onSelect,
}: RecurringCandidateItemProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const catColor = tx.category?.color ?? colors.primaryGold;
  const catIcon = (tx.category?.icon ??
    'repeat') as React.ComponentProps<typeof Feather>['name'];
  const isPaid = tx.status === TransactionStatusEnum.Paid;

  return (
    <TouchableOpacity
      activeOpacity={isCurrentLinked ? 1 : 0.75}
      disabled={isCurrentLinked}
      onPress={onSelect}
      className="flex-row items-center justify-between bg-light-card-background px-4 py-3.5 dark:bg-dark-card-background"
      style={isCurrentLinked ? { opacity: 0.75 } : undefined}>
      <View className="mr-2.5 flex-1 flex-row items-center gap-3">
        <View
          className="h-11 w-11 items-center justify-center rounded-xl"
          style={{ backgroundColor: catColor + '20' }}>
          <Feather name={catIcon} size={18} color={catColor} />
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5">
            <Text
              className="flex-shrink text-sm font-semibold text-light-text-primary dark:text-dark-text-primary"
              numberOfLines={1}>
              {tx.description}
            </Text>
            {isCurrentLinked && (
              <View className="rounded-md bg-light-primary-gold/20 px-1.5 py-0.5 dark:bg-dark-primary-gold/20">
                <Text className="text-[10px] font-bold text-light-primary-gold dark:text-dark-primary-gold">
                  Vinculada
                </Text>
              </View>
            )}
          </View>
          <Text className="mt-0.5 text-xs text-light-text-secondary dark:text-dark-text-secondary">
            {tx.category?.name ?? 'Recorrente'} · {formatShortDatePtBR(tx.date)}
          </Text>
        </View>
      </View>

      <View className="items-end gap-1">
        <Text className="text-sm font-bold text-light-expense-color dark:text-dark-expense-color">
          {formatCurrency(tx.amount)}
        </Text>
        <View
          className={
            isPaid
              ? 'rounded-full bg-light-income-color px-2 py-0.5 dark:bg-dark-income-color'
              : 'rounded-full bg-light-expense-color px-2 py-0.5 dark:bg-dark-expense-color'
          }>
          <Text className="text-[10px] font-semibold text-white">
            {isPaid ? 'Pago' : 'Pendente'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}
