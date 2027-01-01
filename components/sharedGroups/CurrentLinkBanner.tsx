import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';

interface CurrentLinkBannerProps {
  currentLinkedDescription?: string | null;
  onUnlink: () => void;
}

/**
 * Action banner allowing the user to unlink an existing manual recurring link
 * and restore automatic consolidated billing.
 */
export function CurrentLinkBanner({
  currentLinkedDescription,
  onUnlink,
}: CurrentLinkBannerProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onUnlink}
      className="mb-3 flex-row items-center justify-between rounded-xl border border-light-expense-color/40 bg-light-expense-color/10 px-3.5 py-2.5 dark:border-dark-expense-color/40 dark:bg-dark-expense-color/10">
      <View className="mr-2 flex-1 flex-row items-center gap-2">
        <Feather name="unlock" size={14} color={colors.expenseColor} />
        <View className="flex-1">
          <Text className="text-xs font-bold text-light-expense-color dark:text-dark-expense-color">
            Desvincular recorrência atual
          </Text>
          {currentLinkedDescription ? (
            <Text
              className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary"
              numberOfLines={1}>
              Vinculado a: {currentLinkedDescription} (voltar para automático)
            </Text>
          ) : null}
        </View>
      </View>
      <Feather name="chevron-right" size={15} color={colors.expenseColor} />
    </TouchableOpacity>
  );
}
