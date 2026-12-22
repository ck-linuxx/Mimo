import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { PRESS_PRESETS } from 'constants/animations';
import { usePressAnimation } from 'hooks/usePressAnimation';
import { MaterialSymbol } from 'components/MaterialSymbol';
import type { BrapiError } from 'services/brapi/types';

interface BrapiStatusBannerProps {
  error: BrapiError;
  context?: string;
}

export function BrapiStatusBanner({ error, context }: BrapiStatusBannerProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();

  const { animStyle, onPressIn, onPressOut } = usePressAnimation({
    scaleTo: PRESS_PRESETS.button.scale,
    opacityTo: PRESS_PRESETS.button.opacity,
  });

  let title = context ? `${context} indisponível` : 'Dados da brapi indisponíveis';
  let description = error.message;
  let showConfigCta = false;

  if (error.kind === 'no_token') {
    title = 'Configure a brapi';
    description = 'Adicione seu token da brapi em Integrações para visualizar estes dados.';
    showConfigCta = true;
  } else if (error.kind === 'forbidden') {
    title = 'Indisponível no seu plano';
    description = 'Seu plano atual da brapi não inclui este tipo de dado.';
  } else if (error.kind === 'rate_limit') {
    title = 'Limite da brapi atingido';
    description = error.retryAfterSeconds
      ? `Tente novamente em ${error.retryAfterSeconds}s.`
      : 'Limite de requisições atingido. Tente novamente mais tarde.';
  }

  return (
    <View className="gap-3 rounded-2xl border border-light-border-color bg-light-icon-background p-4 dark:border-dark-border-color dark:bg-dark-icon-background">
      <View className="flex-row items-start gap-3">
        <MaterialSymbol name="info" size={18} color={colors.primaryGold} />
        <View className="flex-1 gap-1">
          <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
            {title}
          </Text>
          <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
            {description}
          </Text>
        </View>
      </View>

      {showConfigCta && (
        <Animated.View style={animStyle}>
          <Pressable
            onPress={() => router.push('/brapiSettings')}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            accessibilityRole="button"
            className="self-start rounded-full bg-light-primary-gold px-4 py-2 dark:bg-dark-primary-gold">
            <Text
              style={{ color: colors.primaryGoldContrast }}
              className="text-body-sm font-semibold">
              Configurar brapi
            </Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}
