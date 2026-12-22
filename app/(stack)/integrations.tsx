import React, { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { usePluggyConnections } from 'hooks/pluggy/usePluggyConnections';
import { hasCredentials as hasPluggyCredentials } from 'services/pluggy/credentials';
import { getBrapiToken } from 'services/brapi/credentials';
import { IntegrationCard } from 'components/integrations/IntegrationCard';
import { ScreenHeader } from 'components/ScreenHeader';
import { ScreenWrapper } from 'components/ScreenWrapper';

export default function IntegrationsScreen() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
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
      <ScreenHeader title="Integrações" onBack={() => router.back()} />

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
