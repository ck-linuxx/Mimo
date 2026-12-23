import React from 'react';
import { Text, View } from 'react-native';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { formatCurrency } from 'utils/formatCurrency';
import { formatPercent, formatSignedCurrency, mask } from 'utils/investments/format';
import type { PortfolioSummary } from 'utils/investments/investments';
import { AllocationBar } from './AllocationBar';

interface InvestmentSummaryCardProps {
  summary: PortfolioSummary;
  hidden: boolean;
}

export function InvestmentSummaryCard({ summary, hidden }: InvestmentSummaryCardProps) {
  const { isTablet } = useBreakpoint();

  const hasProfit = summary.totalProfit !== null;
  const isPositive = (summary.totalProfit ?? 0) >= 0;
  const profitColorClass = isPositive
    ? 'text-light-income-color dark:text-dark-income-color'
    : 'text-light-expense-color dark:text-dark-expense-color';
  const totalSizeClass = isTablet ? 'text-title-lg' : 'text-title-md';

  return (
    <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="gap-1">
        <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
          Patrimônio total
        </Text>
        <Text
          numberOfLines={1}
          className={`${totalSizeClass} font-semibold tabular-nums text-light-text-primary dark:text-dark-text-primary`}>
          {mask(formatCurrency(summary.total), hidden)}
        </Text>
      </View>

      {hasProfit && (
        <View className="gap-1 border-t border-light-border-color pt-3 dark:border-dark-border-color">
          <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
            Rendimento total
          </Text>
          <View className="flex-row items-center gap-1.5">
            <Text className={`text-body-sm font-semibold tabular-nums ${profitColorClass}`}>
              {mask(formatSignedCurrency(summary.totalProfit), hidden)}
            </Text>
            {summary.totalProfitPercent !== null && (
              <Text className={`text-label-sm font-medium tabular-nums ${profitColorClass}`}>
                ({formatPercent(summary.totalProfitPercent, true)})
              </Text>
            )}
          </View>
        </View>
      )}

      <AllocationBar items={summary.byCategory} />
    </View>
  );
}
