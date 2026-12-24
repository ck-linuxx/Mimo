import React from 'react';
import { Text, View } from 'react-native';
import { ActionButton } from 'components/ActionButton';
import { MONTH_NAMES } from 'utils/billingCycle';

interface MonthNavigatorProps {
  year: number;
  month: number;
  onNavigate: (direction: 'prev' | 'next') => void;
  className?: string;
  style?: React.ComponentProps<typeof View>['style'];
}

/**
 * Reusable month/year selector bar with previous and next chevron buttons.
 */
export function MonthNavigator({
  year,
  month,
  onNavigate,
  className = 'mb-3 flex-row items-center justify-between rounded-xl border border-light-border-color bg-light-card-background px-2 py-1.5 dark:border-dark-border-color dark:bg-dark-card-background',
  style,
}: MonthNavigatorProps) {
  return (
    <View className={className} style={style}>
      <ActionButton icon="chevron-left" onPress={() => onNavigate('prev')} iconSize={16} />
      <Text className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
        {MONTH_NAMES[month]} {year}
      </Text>
      <ActionButton icon="chevron-right" onPress={() => onNavigate('next')} iconSize={16} />
    </View>
  );
}
