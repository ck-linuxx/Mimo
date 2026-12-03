import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors } from 'themes/colors';
import { useTheme } from 'themes';
import { MONTH_SHORT } from 'utils/billingCycle';
import { WEEKDAY_SHORT } from 'utils/calendar';
import { formatCurrency } from 'utils/formatCurrency';
import type { TopSpendingDay } from 'utils/calendar';

interface TopSpendingDaysProps {
  days: TopSpendingDay[];
  selectedKey: string | null;
  onSelect: (dayKey: string) => void;
  large?: boolean;
}

export function TopSpendingDays({
  days,
  selectedKey,
  onSelect,
  large = false,
}: TopSpendingDaysProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <View className="rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="mb-3 flex-row items-center gap-2">
        <Feather name="trending-up" size={16} color={colors.expenseColor} />
        <Text className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
          Dias com maiores gastos
        </Text>
      </View>
      {days.length === 0 ? (
        <Text className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
          Nenhuma despesa neste mês
        </Text>
      ) : (
        <View className="flex-row gap-3">
          {days.map((item, index) => {
            const [y, m, d] = item.dayKey.split('-').map(Number);
            const date = new Date(y, m - 1, d);
            const isSelected = item.dayKey === selectedKey;
            return (
              <Pressable
                key={item.dayKey}
                onPress={() => onSelect(item.dayKey)}
                className={`flex-1 rounded-xl p-3 ${
                  isSelected
                    ? 'border-2 border-light-primary-gold dark:border-dark-primary-gold'
                    : 'border-2 border-transparent'
                } bg-light-icon-background dark:bg-dark-icon-background`}>
                <View className="mb-1 flex-row items-center gap-2">
                  <View className="h-5 w-5 items-center justify-center rounded-full bg-light-primary-gold dark:bg-dark-primary-gold">
                    <Text className="text-xs font-bold text-light-background dark:text-dark-background">
                      {index + 1}
                    </Text>
                  </View>
                  <Text
                    className={`${large ? 'text-sm' : 'text-xs'} font-semibold text-light-text-primary dark:text-dark-text-primary`}
                    numberOfLines={1}>
                    {WEEKDAY_SHORT[date.getDay()]}, {d} {MONTH_SHORT[m - 1]}
                  </Text>
                </View>
                <Text
                  className={`${large ? 'text-lg' : 'text-sm'} font-bold text-light-expense-color dark:text-dark-expense-color`}
                  numberOfLines={1}
                  adjustsFontSizeToFit>
                  {formatCurrency(item.totalSpent)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
