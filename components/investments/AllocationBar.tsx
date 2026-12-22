import React from 'react';
import { Text, View } from 'react-native';
import type { InvestmentCategory } from 'utils/investments/investments';

interface AllocationItem {
  category: InvestmentCategory;
  label: string;
  value: number;
  percent: number;
}

interface AllocationBarProps {
  items: AllocationItem[];
}

export function AllocationBar({ items }: AllocationBarProps) {
  if (items.length === 0) return null;

  return (
    <View className="gap-3 pt-1">
      <View className="h-2 w-full flex-row gap-1 overflow-hidden rounded-full bg-light-icon-background dark:bg-dark-icon-background">
        {items.map((item) => (
          <View
            key={item.category}
            style={{ flex: Math.max(item.percent, 2) }}
            className={
              item.category === 'renda-fixa'
                ? 'h-full rounded-full bg-light-primary-gold dark:bg-dark-primary-gold'
                : 'h-full rounded-full bg-light-income-color dark:bg-dark-income-color'
            }
          />
        ))}
      </View>

      <View className="flex-row flex-wrap items-center justify-between gap-2">
        {items.map((item) => (
          <View key={item.category} className="flex-row items-center gap-1.5">
            <View
              className={
                item.category === 'renda-fixa'
                  ? 'h-2 w-2 rounded-full bg-light-primary-gold dark:bg-dark-primary-gold'
                  : 'h-2 w-2 rounded-full bg-light-income-color dark:bg-dark-income-color'
              }
            />
            <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
              {item.label}
            </Text>
            <Text className="text-label-sm font-medium text-light-text-primary tabular-nums dark:text-dark-text-primary">
              {Math.round(item.percent)}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
