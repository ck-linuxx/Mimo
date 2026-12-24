import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { formatCurrency } from 'utils/formatCurrency';
import type { MatchCandidate } from 'utils/pluggy/matchingPluggy';
import type { Transaction } from 'db/schema';

interface MatchCandidateRowProps {
  candidate: MatchCandidate;
  highlight?: boolean;
  onSelect: (target: Transaction) => void;
}

/**
 * Renders a single local transaction candidate row inside the Pluggy link modal.
 */
export function MatchCandidateRow({
  candidate,
  highlight = false,
  onSelect,
}: MatchCandidateRowProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const tx = candidate.transaction;
  const isIncome = tx.type === 'income';
  const isPaid = tx.status === 'paid';
  const dateStr = new Date(tx.date).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  });
  const catColor = candidate.categoryColor ?? colors.primaryGold;
  const catIcon = (candidate.categoryIcon ?? 'tag') as React.ComponentProps<typeof Feather>['name'];

  return (
    <TouchableOpacity
      onPress={() => onSelect(tx)}
      activeOpacity={0.7}
      className={
        highlight
          ? 'mb-2.5 flex-row items-center justify-between rounded-2xl border border-light-primary-gold bg-light-card-background p-4 dark:border-dark-primary-gold dark:bg-dark-card-background'
          : 'flex-row items-center justify-between bg-light-card-background px-4 py-3.5 dark:bg-dark-card-background'
      }>
      <View className="flex-1 flex-row items-center gap-3">
        <View
          className="h-12 w-12 items-center justify-center rounded-xl"
          style={{ backgroundColor: catColor + '20' }}>
          <Feather name={catIcon} size={20} color={catColor} />
        </View>

        <View className="mr-2 flex-1">
          <Text
            className="text-[15px] font-semibold text-light-text-primary dark:text-dark-text-primary"
            numberOfLines={2}>
            {tx.description}
          </Text>
          <Text
            className="mt-0.5 text-[13px] text-light-text-secondary dark:text-dark-text-secondary"
            numberOfLines={1}>
            {candidate.categoryName ?? 'Sem categoria'} · {dateStr}
            {(candidate.linkedCount ?? 0) > 0
              ? ` · ${candidate.linkedCount} ${candidate.linkedCount === 1 ? 'vínculo' : 'vínculos'}`
              : ''}
          </Text>
        </View>
      </View>

      <View className="items-end gap-1.5">
        <Text
          className={
            isIncome
              ? 'text-[15px] font-bold text-light-income-color dark:text-dark-income-color'
              : 'text-[15px] font-bold text-light-expense-color dark:text-dark-expense-color'
          }>
          {isIncome ? '+' : '-'}
          {formatCurrency(tx.amount)}
        </Text>
        <View
          className={
            isPaid
              ? 'rounded-full bg-light-income-color px-2.5 py-1 dark:bg-dark-income-color'
              : 'rounded-full bg-light-expense-color px-2.5 py-1 dark:bg-dark-expense-color'
          }>
          <Text className="text-[11px] font-semibold text-white">
            {isPaid ? 'Pago' : 'Pendente'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}
