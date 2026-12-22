import React from 'react';
import { Text, View } from 'react-native';
import { darkColors, lightColors, useTheme } from 'themes';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { HeaderIconButton } from 'components/HeaderIconButton';

interface InvestmentHeaderProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  hidden: boolean;
  onTogglePrivacy: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function InvestmentHeader({
  title,
  subtitle,
  onBack,
  hidden,
  onTogglePrivacy,
  onRefresh,
  refreshing = false,
}: InvestmentHeaderProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const { isTablet } = useBreakpoint();

  return (
    <View className="flex-row items-center justify-between gap-3 border-b border-light-border-color px-4 py-3 dark:border-dark-border-color">
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        <HeaderIconButton
          icon="arrow_back"
          onPress={onBack}
          accessibilityLabel="Voltar"
          color={colors.textPrimary}
        />
        <View className="min-w-0 flex-1 gap-1">
          <Text
            numberOfLines={1}
            className={`${isTablet ? 'text-title-lg' : 'text-title-md'} font-semibold text-light-text-primary dark:text-dark-text-primary`}>
            {title}
          </Text>
          {!!subtitle && (
            <Text
              numberOfLines={1}
              className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
              {subtitle}
            </Text>
          )}
        </View>
      </View>

      <View className="flex-row items-center gap-2">
        {onRefresh && (
          <HeaderIconButton
            icon="refresh"
            onPress={onRefresh}
            disabled={refreshing}
            accessibilityLabel="Atualizar dados"
            color={refreshing ? colors.disabled : colors.textSecondary}
          />
        )}
        <HeaderIconButton
          icon={hidden ? 'visibility_off' : 'visibility'}
          onPress={onTogglePrivacy}
          accessibilityLabel={hidden ? 'Mostrar valores' : 'Ocultar valores'}
          color={colors.textSecondary}
        />
      </View>
    </View>
  );
}
