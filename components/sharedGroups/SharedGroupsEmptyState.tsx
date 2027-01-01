import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';

interface SharedGroupsEmptyStateProps {
  onCreate: () => void;
}

/**
 * Empty state shown on the shared groups management screen when no active groups exist.
 */
export function SharedGroupsEmptyState({ onCreate }: SharedGroupsEmptyStateProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <View className="items-center justify-center py-20">
      <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-light-icon-background dark:bg-dark-icon-background">
        <Feather name="users" size={28} color={colors.textSecondary} />
      </View>
      <Text className="text-lg font-medium text-light-text-secondary dark:text-dark-text-secondary">
        Nenhum grupo criado
      </Text>
      <Text className="mt-1 px-6 text-center text-sm text-light-text-secondary opacity-75 dark:text-dark-text-secondary">
        Crie um grupo para dividir despesas e acompanhar quem pagou a mais
      </Text>
      <TouchableOpacity
        className="mt-5 rounded-2xl bg-light-primary-gold px-6 py-3 dark:bg-dark-primary-gold"
        onPress={onCreate}
        activeOpacity={0.8}>
        <Text className="text-base font-bold text-light-primary-gold-contrast dark:text-dark-primary-gold-contrast">
          Criar primeiro grupo
        </Text>
      </TouchableOpacity>
    </View>
  );
}
