import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { formatFullDate } from 'utils/calendar';
import { formatCurrency } from 'utils/formatCurrency';
import type { PluggyTransaction } from 'db/schema';

interface BankDivergenceAccordionProps {
  linkedItems: PluggyTransaction[];
  totalLinkedAmount: number;
}

/**
 * Expandable alert banner shown in transaction details when linked Pluggy data
 * diverges in amount, date, or bank update status from the local transaction.
 */
export function BankDivergenceAccordion({
  linkedItems,
  totalLinkedAmount,
}: BankDivergenceAccordionProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const [expanded, setExpanded] = useState(false);

  const primary = linkedItems[0];
  if (!primary) return null;

  return (
    <View className="mt-2">
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setExpanded((v) => !v)}
        className="flex-row items-center justify-between rounded-xl border border-light-primary-gold bg-light-primary-gold/15 px-3 py-2.5 dark:border-dark-primary-gold dark:bg-dark-primary-gold/15">
        <View className="flex-row items-center gap-2">
          <Feather name="alert-circle" size={16} color={colors.primaryGold} />
          <Text className="text-[13px] font-bold text-light-primary-gold dark:text-dark-primary-gold">
            Difere do banco
          </Text>
        </View>
        <Feather
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={colors.primaryGold}
        />
      </TouchableOpacity>

      {expanded && (
        <View className="mt-2 gap-1.5 rounded-xl bg-light-icon-background p-3 dark:bg-dark-icon-background">
          <Text className="text-[11px] font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
            Dados originais do banco (Pluggy)
          </Text>
          {linkedItems.length > 1 ? (
            <>
              <Text className="text-[13px] text-light-text-primary dark:text-dark-text-primary">
                Transações vinculadas:{' '}
                <Text className="font-semibold">{linkedItems.length}</Text>
              </Text>
              <Text className="text-[13px] text-light-text-primary dark:text-dark-text-primary">
                Valor total no banco:{' '}
                <Text className="font-semibold">{formatCurrency(totalLinkedAmount)}</Text>
              </Text>
            </>
          ) : (
            <>
              <Text className="text-[13px] text-light-text-primary dark:text-dark-text-primary">
                Descrição: <Text className="font-semibold">{primary.description}</Text>
              </Text>
              <Text className="text-[13px] text-light-text-primary dark:text-dark-text-primary">
                Valor no banco:{' '}
                <Text className="font-semibold">{formatCurrency(primary.amount)}</Text>
              </Text>
              <Text className="text-[13px] text-light-text-primary dark:text-dark-text-primary">
                Data no banco:{' '}
                <Text className="font-semibold">{formatFullDate(primary.date)}</Text>
              </Text>
            </>
          )}
        </View>
      )}
    </View>
  );
}
