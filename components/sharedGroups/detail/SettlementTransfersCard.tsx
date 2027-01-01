import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { InfoCard } from 'components/InfoCard';
import { MemberColorDot } from 'components/sharedGroups/MemberAvatar';
import type { SettlementTransfer } from 'types/sharedGroup';
import { formatCurrency } from 'utils/formatCurrency';
import { getMemberDisplayName } from 'utils/sharedGroups/members';

interface SettlementTransfersCardProps {
  transfers: SettlementTransfer[];
}

/**
 * Displays the suggested monthly settlement transfers ("Para quem enviar neste mês").
 */
export function SettlementTransfersCard({ transfers }: SettlementTransfersCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <InfoCard className="border border-light-border-color dark:border-dark-border-color">
      <View className="mb-3 flex-row items-center gap-2">
        <Feather name="send" size={16} color={colors.primaryGold} />
        <Text className="text-base font-bold text-light-text-primary dark:text-dark-text-primary">
          Para quem enviar neste mês
        </Text>
      </View>

      {transfers.length === 0 ? (
        <Text className="py-1 text-sm text-light-text-secondary dark:text-dark-text-secondary">
          Nenhuma transferência pendente entre os participantes neste mês.
        </Text>
      ) : (
        <View className="gap-2">
          {transfers.map((tr) => (
            <View
              key={`${tr.fromMember.id}-${tr.toMember.id}`}
              className="flex-row items-center justify-between rounded-xl border border-light-border-color bg-light-icon-background px-3.5 py-3 dark:border-dark-border-color dark:bg-dark-icon-background">
              <View className="mr-2 flex-1 flex-row flex-wrap items-center gap-2">
                <View
                  className="flex-row items-center gap-1.5 rounded-lg px-2 py-1"
                  style={{ backgroundColor: tr.fromMember.color + '22' }}>
                  <MemberColorDot color={tr.fromMember.color} />
                  <Text
                    className="text-xs font-bold"
                    style={{ color: tr.fromMember.color }}>
                    {getMemberDisplayName(tr.fromMember, 'app')}
                  </Text>
                </View>

                <Feather name="arrow-right" size={14} color={colors.textSecondary} />

                <View
                  className="flex-row items-center gap-1.5 rounded-lg px-2 py-1"
                  style={{ backgroundColor: tr.toMember.color + '22' }}>
                  <MemberColorDot color={tr.toMember.color} />
                  <Text
                    className="text-xs font-bold"
                    style={{ color: tr.toMember.color }}>
                    {getMemberDisplayName(tr.toMember, 'app')}
                  </Text>
                </View>
              </View>

              <Text className="text-base font-bold text-light-text-primary dark:text-dark-text-primary">
                {formatCurrency(tr.amount)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </InfoCard>
  );
}
