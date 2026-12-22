import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { darkColors, lightColors, useTheme } from 'themes';
import { PRESS_PRESETS } from 'constants/animations';
import { usePressAnimation } from 'hooks/usePressAnimation';
import { MaterialSymbol, type MaterialSymbolName } from 'components/MaterialSymbol';

interface IntegrationCardProps {
  icon: MaterialSymbolName;
  title: string;
  subtitle: string;
  configured: boolean;
  accentColor: string;
  badgeCount?: number;
  onPress: () => void;
}

export function IntegrationCard({
  icon,
  title,
  subtitle,
  configured,
  accentColor,
  badgeCount = 0,
  onPress,
}: IntegrationCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const { animStyle, onPressIn, onPressOut } = usePressAnimation({
    scaleTo: PRESS_PRESETS.card.scale,
    opacityTo: PRESS_PRESETS.card.opacity,
  });

  const statusBgClass = configured
    ? 'bg-light-income-color/20 dark:bg-dark-income-color/20'
    : 'bg-light-icon-background dark:bg-dark-icon-background';
  const statusTextClass = configured
    ? 'font-semibold text-light-income-color dark:text-dark-income-color'
    : 'font-medium text-light-text-secondary dark:text-dark-text-secondary';

  return (
    <Animated.View style={animStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        className="flex-row items-center justify-between gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View
            className="h-12 w-12 items-center justify-center rounded-xl"
            style={{ backgroundColor: accentColor + '20' }}>
            <MaterialSymbol name={icon} size={24} color={accentColor} />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            <View className="flex-row flex-wrap items-center gap-2">
              <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
                {title}
              </Text>
              <View className={`rounded-full px-2.5 py-0.5 ${statusBgClass}`}>
                <Text className={`text-caption ${statusTextClass}`}>
                  {configured ? 'Conectado' : 'Não configurado'}
                </Text>
              </View>
            </View>
            <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
              {subtitle}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-2">
          {badgeCount > 0 && (
            <View className="rounded-full bg-light-primary-gold px-2 py-0.5 dark:bg-dark-primary-gold">
              <Text
                style={{ color: colors.primaryGoldContrast }}
                className="text-label-sm font-medium tabular-nums">
                {badgeCount}
              </Text>
            </View>
          )}
          <MaterialSymbol name="chevron_right" size={18} color={colors.textSecondary} />
        </View>
      </Pressable>
    </Animated.View>
  );
}
