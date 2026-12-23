import React, { useCallback } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useInvestmentById } from 'hooks/pluggy/usePluggyInvestments';
import { usePrivacyMode } from 'hooks/usePrivacyMode';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { Skeleton } from 'components/Skeleton';
import { InvestmentHeader } from 'components/investments/InvestmentHeader';
import { InvestmentInvestidor10Card } from 'components/investments/InvestmentInvestidor10Card';
import { InvestmentPositionCard } from 'components/investments/InvestmentPositionCard';

export default function InvestmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();

  const { investment, loading: loadingInv, refetch: refetchInv } = useInvestmentById(id);
  const { hidden, toggle: togglePrivacy } = usePrivacyMode();

  useFocusEffect(
    useCallback(() => {
      void refetchInv();
    }, [refetchInv])
  );

  const renderContent = () => {
    if (loadingInv) {
      return (
        <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
          <Skeleton width="40%" height={14} borderRadius={6} />
          <Skeleton width="60%" height={28} borderRadius={8} />
          <Skeleton width="100%" height={40} borderRadius={8} />
        </View>
      );
    }

    if (!investment) {
      return (
        <View className="items-center rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
          <Text className="text-sm leading-5 text-light-text-secondary dark:text-dark-text-secondary">
            Ativo não encontrado na carteira.
          </Text>
        </View>
      );
    }

    return (
      <>
        <InvestmentPositionCard investment={investment} hidden={hidden} />
        <InvestmentInvestidor10Card cls={investment.cls} ticker={investment.ticker} />
      </>
    );
  };

  return (
    <ScreenWrapper maxWidth={448}>
      <InvestmentHeader
        title={investment?.title ?? 'Detalhe do ativo'}
        onBack={() => router.back()}
        hidden={hidden}
        onTogglePrivacy={togglePrivacy}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 24,
          paddingBottom: 40,
          gap: 24,
        }}>
        {renderContent()}
      </ScrollView>
    </ScreenWrapper>
  );
}
