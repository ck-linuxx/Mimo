import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { AnimatedPillAction } from 'components/sharedGroups/AnimatedPillAction';
import { TransactionStatusEnum, type TransactionWithCategory } from 'types';
import { formatCurrency } from 'utils/formatCurrency';

interface RecurringLinkSectionProps {
  consolidatedTx: TransactionWithCategory | null;
  onOpenDetails: () => void;
  onOpenLinkModal: () => void;
}

/**
 * Displays the consolidated main-list transaction status and link/unlink trigger
 * inside `MonthlySummaryCard`.
 */
export function RecurringLinkSection({
  consolidatedTx,
  onOpenDetails,
  onOpenLinkModal,
}: RecurringLinkSectionProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <View className="mt-4 border-t border-light-border-color pt-3.5 dark:border-dark-border-color">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text className="text-xs font-semibold text-light-text-secondary dark:text-dark-text-secondary">
            Transação na Listagem Principal
          </Text>
          {consolidatedTx ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onOpenDetails}
              className="mt-1.5 flex-row flex-wrap items-center gap-2">
              <Feather name="repeat" size={14} color={colors.primaryGold} />
              <Text
                className="flex-shrink text-sm font-semibold text-light-text-primary dark:text-dark-text-primary"
                numberOfLines={1}>
                {consolidatedTx.description} · {formatCurrency(consolidatedTx.amount)}
              </Text>
              <View
                className={
                  consolidatedTx.status === TransactionStatusEnum.Paid
                    ? 'rounded-full bg-light-income-color px-2 py-0.5 dark:bg-dark-income-color'
                    : 'rounded-full bg-light-expense-color px-2 py-0.5 dark:bg-dark-expense-color'
                }>
                <Text className="text-[10px] font-bold text-white">
                  {consolidatedTx.status === TransactionStatusEnum.Paid ? 'Pago' : 'Pendente'}
                </Text>
              </View>
            </TouchableOpacity>
          ) : (
            <Text className="mt-1 text-xs text-light-text-secondary dark:text-dark-text-secondary">
              Criada automaticamente ao lançar contas ou vincule uma recorrência.
            </Text>
          )}
        </View>

        <AnimatedPillAction
          icon="link"
          label={consolidatedTx ? 'Trocar vínculo' : 'Vincular'}
          variant="goldTint"
          primaryGold={colors.primaryGold}
          onPress={onOpenLinkModal}
        />
      </View>
    </View>
  );
}
