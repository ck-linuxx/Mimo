import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { Loading } from 'components/Loading';
import { ScreenHeader } from 'components/ScreenHeader';
import { ScreenWrapper } from 'components/ScreenWrapper';

interface SharedGroupDetailStateProps {
  variant: 'loading' | 'not-found';
  maxWidth: number;
  onBack: () => void;
}

/**
 * Loading and not-found fallback views for `SharedGroupDetailScreen`.
 */
export function SharedGroupDetailState({
  variant,
  maxWidth,
  onBack,
}: SharedGroupDetailStateProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  if (variant === 'loading') {
    return (
      <ScreenWrapper style={{ backgroundColor: colors.background }} maxWidth={maxWidth}>
        <ScreenHeader title="Grupo Compartilhado" onBack={onBack} />
        <View className="flex-1 items-center justify-center">
          <Loading message="Carregando grupo..." size="medium" />
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper style={{ backgroundColor: colors.background }} maxWidth={maxWidth}>
      <ScreenHeader title="Grupo não encontrado" onBack={onBack} />
      <View className="flex-1 items-center justify-center px-6">
        <Feather name="alert-circle" size={40} color={colors.expenseColor} />
        <Text className="mt-3 text-center text-base text-light-text-secondary dark:text-dark-text-secondary">
          Não foi possível localizar este grupo compartilhado.
        </Text>
      </View>
    </ScreenWrapper>
  );
}
