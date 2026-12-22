import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { darkColors, lightColors, useTheme } from 'themes';
import { PRESS_PRESETS } from 'constants/animations';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { usePressAnimation } from 'hooks/usePressAnimation';
import { MaterialSymbol } from 'components/MaterialSymbol';
import { formatCurrency } from 'utils/formatCurrency';
import { formatPercent, formatSignedCurrency, mask } from 'utils/investments/format';
import type { PortfolioSummary } from 'utils/investments/investments';
import { AllocationBar } from './AllocationBar';

interface InvestmentSummaryCardProps {
  summary: PortfolioSummary;
  hidden: boolean;
  onPressReports: () => void;
}

export function InvestmentSummaryCard({
  summary,
  hidden,
  onPressReports,
}: InvestmentSummaryCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const { isTablet } = useBreakpoint();

  const { animStyle: btnAnimStyle, onPressIn, onPressOut } = usePressAnimation({
    scaleTo: PRESS_PRESETS.cta.scale,
    opacityTo: PRESS_PRESETS.cta.opacity,
  });

  const hasProfit = summary.totalProfit !== null;
  const isPositive = (summary.totalProfit ?? 0) >= 0;
  const profitColorClass = isPositive
    ? 'text-light-income-color dark:text-dark-income-color'
    : 'text-light-expense-color dark:text-dark-expense-color';
  const totalSizeClass = isTablet ? 'text-title-lg' : 'text-title-md';

  return (
    <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
            Patrimônio total
          </Text>
          <Text
            numberOfLines={1}
            className={`${totalSizeClass} font-semibold text-light-text-primary tabular-nums dark:text-dark-text-primary`}>
            {mask(formatCurrency(summary.total), hidden)}
          </Text>
        </View>

        <Animated.View style={btnAnimStyle}>
          <Pressable
            onPress={onPressReports}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            accessibilityRole="button"
            accessibilityLabel="Abrir relatórios de investimentos"
            className="flex-row items-center gap-1.5 rounded-full border border-light-border-color bg-light-icon-background px-3 py-2 dark:border-dark-border-color dark:bg-dark-icon-background">
            <MaterialSymbol name="bar_chart" size={16} color={colors.primaryGold} />
            <Text className="text-body-sm font-semibold text-light-text-primary dark:text-dark-text-primary">
              Relatórios
            </Text>
          </Pressable>
        </Animated.View>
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
