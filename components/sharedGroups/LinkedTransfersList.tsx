import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import type { SettlementTransfer } from 'types/sharedGroup';
import { formatCurrency } from 'utils/formatCurrency';
import { getMemberDisplayName } from 'utils/sharedGroups/members';

interface LinkedTransfersListProps {
  transfers: SettlementTransfer[];
}

/**
 * Compact banner listing monthly settlement transfers inside `LinkedSharedTransactionsCard`.
 */
export function LinkedTransfersList({ transfers }: LinkedTransfersListProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  if (transfers.length === 0) return null;

  return (
    <View className="border-b border-light-border-color bg-light-primary-gold/10 px-4 py-2.5 dark:border-dark-border-color dark:bg-dark-primary-gold/10">
      <Text className="mb-1 text-[11px] font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
        Para quem enviar neste mês
      </Text>
      {transfers.map((tr) => (
        <View
          key={`${tr.fromMember.id}-${tr.toMember.id}`}
          className="flex-row items-center justify-between py-0.5">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-xs font-bold" style={{ color: tr.fromMember.color }}>
              {getMemberDisplayName(tr.fromMember, 'app')}
            </Text>
            <Feather name="arrow-right" size={12} color={colors.textSecondary} />
            <Text className="text-xs font-bold" style={{ color: tr.toMember.color }}>
              {getMemberDisplayName(tr.toMember, 'app')}
            </Text>
          </View>
          <Text className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary">
            {formatCurrency(tr.amount)}
          </Text>
        </View>
      ))}
    </View>
  );
}
