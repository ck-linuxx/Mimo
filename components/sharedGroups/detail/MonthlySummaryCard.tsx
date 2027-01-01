import React from 'react';
import { Text, View } from 'react-native';
import { darkColors, lightColors, useTheme } from 'themes';
import { InfoCard } from 'components/InfoCard';
import { StatCard } from 'components/StatCard';
import { RecurringLinkSection } from 'components/sharedGroups/detail/RecurringLinkSection';
import type { TransactionWithCategory } from 'types';
import { formatCurrency } from 'utils/formatCurrency';

interface MonthlySummaryCardProps {
  totalAmount: number;
  ownerQuotaAmount: number;
  consolidatedTx: TransactionWithCategory | null;
  onOpenConsolidatedDetails: () => void;
  onOpenLinkModal: () => void;
}

/**
 * Displays the group's monthly total, owner's quota, and consolidated main-list transaction link.
 */
export function MonthlySummaryCard({
  totalAmount,
  ownerQuotaAmount,
  consolidatedTx,
  onOpenConsolidatedDetails,
  onOpenLinkModal,
}: MonthlySummaryCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <InfoCard className="border border-light-border-color dark:border-dark-border-color">
      <Text className="mb-3 text-base font-bold text-light-text-primary dark:text-dark-text-primary">
        Resumo do Mês
      </Text>

      <View className="flex-row gap-3">
        <StatCard label="Total do Grupo" value={formatCurrency(totalAmount)} />
        <StatCard
          label="Sua Parte (Cota)"
          value={formatCurrency(ownerQuotaAmount)}
          valueColor={colors.primaryGold}
        />
      </View>

      <RecurringLinkSection
        consolidatedTx={consolidatedTx}
        onOpenDetails={onOpenConsolidatedDetails}
        onOpenLinkModal={onOpenLinkModal}
      />
    </InfoCard>
  );
}
