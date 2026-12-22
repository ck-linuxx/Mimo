import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useFocusEffect, useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { PRESS_PRESETS } from 'constants/animations';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { usePressAnimation } from 'hooks/usePressAnimation';
import { usePluggyConnections } from 'hooks/pluggy/usePluggyConnections';
import { hasCredentials as hasPluggyCredentials } from 'services/pluggy/credentials';
import { getBrapiToken } from 'services/brapi/credentials';
import { HeaderIconButton } from 'components/HeaderIconButton';
import { ScreenWrapper } from 'components/ScreenWrapper';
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

function IntegrationCard({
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
          <View className="h-10 w-10 items-center justify-center rounded-full bg-light-icon-background dark:bg-dark-icon-background">
            <MaterialSymbol name={icon} size={18} color={accentColor} />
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

export default function IntegrationsScreen() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const { isTablet } = useBreakpoint();
  const router = useRouter();

  const { pendingCount, refetch: refetchConnections } = usePluggyConnections();
  const [pluggyConfigured, setPluggyConfigured] = useState(false);
  const [brapiConfigured, setBrapiConfigured] = useState(false);

  const loadStatuses = useCallback(async () => {
    const [hasPluggy, brapiToken] = await Promise.all([hasPluggyCredentials(), getBrapiToken()]);
    setPluggyConfigured(hasPluggy);
    setBrapiConfigured(!!brapiToken);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadStatuses();
      refetchConnections();
    }, [loadStatuses, refetchConnections])
  );

  return (
    <ScreenWrapper maxWidth={448}>
      <View className="flex-row items-center gap-3 border-b border-light-border-color px-4 py-3 dark:border-dark-border-color">
        <HeaderIconButton
          icon="arrow_back"
          onPress={() => router.back()}
          accessibilityLabel="Voltar"
          color={colors.textPrimary}
        />
        <View className="flex-1 gap-1">
          <Text
            className={`${isTablet ? 'text-title-lg' : 'text-title-md'} font-semibold text-light-text-primary dark:text-dark-text-primary`}>
            Integrações
          </Text>
          <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
            Conexões externas configuradas no dispositivo
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 24,
          paddingBottom: 40,
          gap: 8,
        }}>
        <IntegrationCard
          icon="sync"
          title="Pluggy"
          subtitle="Open Finance: transações bancárias e carteira de investimentos"
          configured={pluggyConfigured}
          accentColor={colors.primaryGold}
          badgeCount={pendingCount}
          onPress={() => router.push('/pluggySettings')}
        />

        <IntegrationCard
          icon="trending_up"
          title="brapi"
          subtitle="Cotações, histórico de 3 meses e proventos da B3"
          configured={brapiConfigured}
          accentColor={colors.incomeColor}
          onPress={() => router.push('/brapiSettings')}
        />
      </ScrollView>
    </ScreenWrapper>
  );
}
