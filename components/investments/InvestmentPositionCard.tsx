import React from 'react';
import { Text, View } from 'react-native';
import { useBrapiQuote } from 'hooks/brapi/useBrapiAsset';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { formatCurrency } from 'utils/formatCurrency';
import {
  formatPercent,
  formatQuantity,
  formatSignedCurrency,
  mask,
} from 'utils/investments/format';
import type { Investment } from 'utils/investments/investments';

interface InvestmentPositionCardProps {
  investment: Investment;
  hidden: boolean;
}

export function InvestmentPositionCard({ investment, hidden }: InvestmentPositionCardProps) {
  const { isTablet } = useBreakpoint();
  const quoteQuery = useBrapiQuote(investment.ticker);
  const currentPrice = quoteQuery.quote?.price ?? investment.unitPrice ?? null;

  const hasProfit = investment.profit !== null;
  const isPositive = (investment.profit ?? 0) >= 0;
  const profitColorClass = isPositive
    ? 'text-light-income-color dark:text-dark-income-color'
    : 'text-light-expense-color dark:text-dark-expense-color';

  const formattedCurrentPrice =
    currentPrice !== null ? mask(formatCurrency(currentPrice), hidden) : '—';

  return (
    <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
            Posição atual
          </Text>
          <Text
            className={`${isTablet ? 'text-title-lg' : 'text-title-md'} font-semibold tabular-nums text-light-text-primary dark:text-dark-text-primary`}>
            {mask(formatCurrency(investment.balance), hidden)}
          </Text>
        </View>

        {hasProfit && (
          <View className="items-end gap-1">
            <Text className={`text-kpi-sm font-semibold tabular-nums ${profitColorClass}`}>
              {mask(formatSignedCurrency(investment.profit), hidden)}
            </Text>
            {investment.profitPercent !== null && (
              <Text className={`text-label-sm font-medium tabular-nums ${profitColorClass}`}>
                {formatPercent(investment.profitPercent, true)}
              </Text>
            )}
          </View>
        )}
      </View>

      <View className="flex-row justify-between gap-3 border-t border-light-border-color pt-3 dark:border-dark-border-color">
        <View className="flex-1 gap-1">
          <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
            Cotas
          </Text>
          <Text className="text-body-sm font-semibold tabular-nums text-light-text-primary dark:text-dark-text-primary">
            {mask(formatQuantity(investment.quantity), hidden)}
          </Text>
        </View>
        <View className="flex-1 items-end gap-1">
          <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
            Cotação atual
          </Text>
          <Text className="text-body-sm font-semibold tabular-nums text-light-text-primary dark:text-dark-text-primary">
            {formattedCurrentPrice}
          </Text>
        </View>
      </View>
    </View>
  );
}
