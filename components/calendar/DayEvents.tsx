import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { TransactionItem } from 'components/TransactionItem';
import { darkColors, lightColors } from 'themes/colors';
import { useTheme } from 'themes';
import { MONTH_NAMES } from 'utils/billingCycle';
import { WEEKDAY_SHORT } from 'utils/calendar';
import { formatCurrency } from 'utils/formatCurrency';
import type { DayEventsSummary } from 'utils/calendar';

interface DayEventsProps {
  date: Date;
  summary: DayEventsSummary | undefined;
  askForReceipt: boolean;
  onStatusChanged: () => void;
}

export function DayEvents({ date, summary, askForReceipt, onStatusChanged }: DayEventsProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const title = `${WEEKDAY_SHORT[date.getDay()]}, ${date.getDate()} de ${MONTH_NAMES[date.getMonth()]}`;

  if (!summary || summary.items.length === 0) {
    return (
      <View className="items-center rounded-2xl border border-light-border-color bg-light-card-background p-10 dark:border-dark-border-color dark:bg-dark-card-background">
        <Feather name="calendar" size={40} color={colors.textSecondary} />
        <Text className="mt-3 text-base font-medium text-light-text-secondary dark:text-dark-text-secondary">
          Nenhuma transação neste dia
        </Text>
        <Text className="mt-1 text-xs text-light-text-secondary dark:text-dark-text-secondary">
          {title}
        </Text>
      </View>
    );
  }

  const count = summary.items.length;

  return (
    <View className="overflow-hidden rounded-2xl border border-light-border-color bg-light-card-background dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="flex-row items-center justify-between border-b border-light-border-color px-4 py-3 dark:border-dark-border-color">
        <View>
          <Text className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
            {title}
          </Text>
          <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
            {count} {count === 1 ? 'transação' : 'transações'}
          </Text>
        </View>
        <View className="items-end">
          <Text className="text-base font-bold text-light-expense-color dark:text-dark-expense-color">
            {formatCurrency(summary.totalSpent)}
          </Text>
          <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
            Total gasto
          </Text>
        </View>
      </View>
      {summary.items.map((tx) => (
        <TransactionItem
          key={tx.id}
          transaction={tx}
          variant="simple"
          askForReceipt={askForReceipt}
          onStatusChanged={onStatusChanged}
        />
      ))}
    </View>
  );
}
