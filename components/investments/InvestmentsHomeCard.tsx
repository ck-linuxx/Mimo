import React, { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useFocusEffect, useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { PRESS_PRESETS } from 'constants/animations';
import { usePressAnimation } from 'hooks/usePressAnimation';
import { MaterialSymbol } from 'components/MaterialSymbol';
import { Skeleton } from 'components/Skeleton';
import { usePluggyInvestments } from 'hooks/pluggy/usePluggyInvestments';
import { usePrivacyMode } from 'hooks/usePrivacyMode';
import { formatCurrency } from 'utils/formatCurrency';
import { mask } from 'utils/investments/format';

export function InvestmentsHomeCard() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();
  const { investments, summary, configured, loading, refetch } = usePluggyInvestments();
  const { hidden } = usePrivacyMode();

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch])
  );

  const { animStyle, onPressIn, onPressOut } = usePressAnimation({
    scaleTo: PRESS_PRESETS.card.scale,
    opacityTo: PRESS_PRESETS.card.opacity,
  });

  const handlePress = useCallback(() => {
    router.push(configured ? '/investments' : '/integrations');
  }, [configured, router]);

  if (loading) {
    return (
      <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
        <Skeleton width="45%" height={14} borderRadius={6} />
        <Skeleton width="60%" height={22} borderRadius={6} />
      </View>
    );
  }

  const countLabel = investments.length === 1 ? '1 ativo' : `${investments.length} ativos`;

  return (
    <Animated.View style={animStyle}>
      <Pressable
        onPress={handlePress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel="Abrir tela de investimentos"
        className="flex-row items-center justify-between gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-10 w-10 items-center justify-center rounded-full bg-light-icon-background dark:bg-dark-icon-background">
            <MaterialSymbol name="trending_up" size={18} color={colors.primaryGold} />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            {configured ? (
              <>
                <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
                  Patrimônio · {countLabel}
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-title-md font-semibold text-light-text-primary tabular-nums dark:text-dark-text-primary">
                  {mask(formatCurrency(summary.total), hidden)}
                </Text>
              </>
            ) : (
              <>
                <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
                  Conectar investimentos
                </Text>
                <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
                  Configure a Pluggy em Integrações
                </Text>
              </>
            )}
          </View>
        </View>

        <MaterialSymbol name="chevron_right" size={18} color={colors.textSecondary} />
      </Pressable>
    </Animated.View>
  );
}
