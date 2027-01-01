import React from 'react';
import { Text, View } from 'react-native';
import { formatCurrency } from 'utils/formatCurrency';
import { formatOwnerQuotaSigned } from 'utils/sharedGroups/sharedFormatters';

interface SharedGroupSummaryRowProps {
  totalAmount: number;
  ownerQuotaAmount: number;
  /** `'stacked'` aligns right (cards); `'signed'` highlights credit/expense (linked details). */
  variant?: 'stacked' | 'signed';
}

/**
 * Displays the group's monthly total alongside the owner's share ("Sua parte").
 */
export function SharedGroupSummaryRow({
  totalAmount,
  ownerQuotaAmount,
  variant = 'stacked',
}: SharedGroupSummaryRowProps) {
  if (variant === 'signed') {
    const { text, isCredit } = formatOwnerQuotaSigned(ownerQuotaAmount);
    return (
      <View className="items-end">
        <Text
          className={
            isCredit
              ? 'text-base font-bold text-light-income-color dark:text-dark-income-color'
              : 'text-base font-bold text-light-expense-color dark:text-dark-expense-color'
          }>
          {text}
        </Text>
        <Text className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
          Sua parte
        </Text>
      </View>
    );
  }

  return (
    <View className="mr-2 items-end">
      <Text className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
        {formatCurrency(totalAmount)}
      </Text>
      <Text className="mt-0.5 text-xs text-light-text-secondary dark:text-dark-text-secondary">
        Sua parte: {formatCurrency(ownerQuotaAmount)}
      </Text>
    </View>
  );
}
