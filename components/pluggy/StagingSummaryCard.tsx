import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { formatCurrency } from 'utils/formatCurrency';
import type { EnrichedStagingItem } from 'hooks/pluggy/usePluggyInbox';

interface StagingSummaryCardProps {
  item: EnrichedStagingItem;
}

/**
 * Displays a compact summary of the bank staging transaction currently being linked.
 */
export function StagingSummaryCard({ item }: StagingSummaryCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const isIncome = item.staging.type === 'income';
  const dateStr = new Date(item.staging.date).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const bankLabel =
    [item.connection?.connectorName, item.bankAccount?.name].filter(Boolean).join(' · ') || 'Banco';

  return (
    <View className="mb-3 rounded-2xl border border-light-border-color bg-light-card-background p-3.5 dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-1.5">
          <Feather name="download" size={12} color={colors.primaryGold} />
          <Text className="text-[11px] font-bold uppercase tracking-wider text-light-primary-gold dark:text-dark-primary-gold">
            Transação sendo importada
          </Text>
        </View>
        <Text className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
          {item.staging.externalStatus === 'PENDING' ? 'Pendente no banco' : 'Paga'}
        </Text>
      </View>

      <View className="mt-1.5 flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text
            className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary"
            numberOfLines={2}>
            {item.staging.description}
          </Text>
          <Text className="mt-0.5 text-xs text-light-text-secondary dark:text-dark-text-secondary">
            {dateStr} · {bankLabel}
            {item.staging.installmentNumber && item.staging.totalInstallments
              ? ` · Parcela ${item.staging.installmentNumber}/${item.staging.totalInstallments}`
              : ''}
          </Text>
        </View>

        <Text
          className={
            isIncome
              ? 'text-base font-bold text-light-income-color dark:text-dark-income-color'
              : 'text-base font-bold text-light-expense-color dark:text-dark-expense-color'
          }>
          {isIncome ? '+' : '-'}
          {formatCurrency(item.staging.amount)}
        </Text>
      </View>
    </View>
  );
}
