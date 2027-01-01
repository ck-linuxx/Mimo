import React from 'react';
import { Text, View } from 'react-native';
import { darkColors, lightColors, useTheme } from 'themes';
import { InfoCard } from 'components/InfoCard';
import { AnimatedPillAction } from 'components/sharedGroups/AnimatedPillAction';
import { MemberAvatar } from 'components/sharedGroups/MemberAvatar';
import type { MemberMonthlySummary } from 'types/sharedGroup';
import { formatCurrency } from 'utils/formatCurrency';
import { getMemberDisplayName } from 'utils/sharedGroups/members';
import { formatPercentageLabel } from 'utils/sharedGroups/sharedFormatters';

interface MemberBalancesCardProps {
  memberSummaries: MemberMonthlySummary[];
  onManagePercentages: () => void;
}

/**
 * Displays per-member split percentages, amounts paid, quotas, and net balance
 * ("Pagou a mais" / "Deve pagar" / "Quitado") for the selected month.
 */
export function MemberBalancesCard({
  memberSummaries,
  onManagePercentages,
}: MemberBalancesCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <InfoCard className="border border-light-border-color dark:border-dark-border-color">
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-base font-bold text-light-text-primary dark:text-dark-text-primary">
          Divisão por Pessoa
        </Text>
        <AnimatedPillAction
          icon="sliders"
          label="Ajustar %"
          variant="iconBg"
          primaryGold={colors.primaryGold}
          onPress={onManagePercentages}
        />
      </View>

      <View className="gap-2.5">
        {memberSummaries.map((ms) => {
          const displayName = getMemberDisplayName(ms.member, 'app');
          const paidExtra = ms.netBalance > 0.009;
          const owes = ms.netBalance < -0.009;

          return (
            <View
              key={ms.member.id}
              className="flex-row items-center justify-between rounded-2xl border border-light-border-color bg-light-icon-background p-3.5 dark:border-dark-border-color dark:bg-dark-icon-background">
              <View className="mr-2 flex-1 flex-row items-center gap-3">
                <MemberAvatar
                  color={ms.member.color}
                  icon={ms.member.isOwner ? 'user-check' : 'user'}
                  size="md"
                />
                <View className="flex-1">
                  <View className="flex-row flex-wrap items-center gap-1.5">
                    <Text
                      className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary"
                      numberOfLines={1}>
                      {displayName}
                    </Text>
                    <View
                      className="rounded-full px-2 py-0.5"
                      style={{ backgroundColor: ms.member.color + '22' }}>
                      <Text
                        className="text-[11px] font-bold"
                        style={{ color: ms.member.color }}>
                        {formatPercentageLabel(ms.effectivePercentage)}
                      </Text>
                    </View>
                    {ms.member.archivedAt != null && (
                      <View className="rounded-full bg-light-card-background px-2 py-0.5 dark:bg-dark-card-background">
                        <Text className="text-[10px] font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                          Arquivado em{' '}
                          {new Date(ms.member.archivedAt).toLocaleDateString('pt-BR')}
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text className="mt-1 text-xs text-light-text-secondary dark:text-dark-text-secondary">
                    Já pagou: {formatCurrency(ms.paidAmount)} · Cota:{' '}
                    {formatCurrency(ms.quotaAmount)}
                  </Text>
                </View>
              </View>

              <View className="items-end">
                {paidExtra && (
                  <>
                    <Text className="text-sm font-bold text-light-income-color dark:text-dark-income-color">
                      +{formatCurrency(ms.netBalance)}
                    </Text>
                    <Text className="text-[11px] font-semibold text-light-income-color dark:text-dark-income-color">
                      Pagou a mais
                    </Text>
                  </>
                )}
                {owes && (
                  <>
                    <Text className="text-sm font-bold text-light-expense-color dark:text-dark-expense-color">
                      -{formatCurrency(Math.abs(ms.netBalance))}
                    </Text>
                    <Text className="text-[11px] font-semibold text-light-expense-color dark:text-dark-expense-color">
                      Deve pagar
                    </Text>
                  </>
                )}
                {!paidExtra && !owes && (
                  <Text className="text-xs font-bold text-light-text-secondary dark:text-dark-text-secondary">
                    Quitado
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </InfoCard>
  );
}
