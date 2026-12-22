import React, { useCallback, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { usePluggyInvestments } from 'hooks/pluggy/usePluggyInvestments';
import { usePrivacyMode } from 'hooks/usePrivacyMode';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { AppButton } from 'components/AppButton';
import { MaterialSymbol } from 'components/MaterialSymbol';
import { Skeleton } from 'components/Skeleton';
import { InvestmentHeader } from 'components/investments/InvestmentHeader';
import { InvestmentSummaryCard } from 'components/investments/InvestmentSummaryCard';
import {
  InvestmentFilterChips,
  type InvestmentFilter,
} from 'components/investments/InvestmentFilterChips';
import { InvestmentAssetCard } from 'components/investments/InvestmentAssetCard';

const REFRESH_THROTTLE_MS = 10_000;

export default function InvestmentsScreen() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();

  const { investments, summary, configured, loading, refreshing, error, refetch } =
    usePluggyInvestments();
  const { hidden, toggle: togglePrivacy } = usePrivacyMode();

  const [filter, setFilter] = useState<InvestmentFilter>('all');
  const lastManualRefreshRef = useRef(0);

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch])
  );

  const handleManualRefresh = useCallback(() => {
    const now = Date.now();
    if (now - lastManualRefreshRef.current < REFRESH_THROTTLE_MS) return;
    lastManualRefreshRef.current = now;
    void refetch();
  }, [refetch]);

  const filtered = useMemo(() => {
    const list = filter === 'all' ? investments : investments.filter((i) => i.category === filter);
    return [...list].sort((a, b) => b.balance - a.balance);
  }, [filter, investments]);

  const countText = filtered.length === 1 ? '1 ativo' : `${filtered.length} ativos`;

  return (
    <ScreenWrapper maxWidth={448}>
      <InvestmentHeader
        title="Investimentos"
        subtitle="Carteira consolidada"
        onBack={() => router.back()}
        hidden={hidden}
        onTogglePrivacy={togglePrivacy}
        onRefresh={configured ? handleManualRefresh : undefined}
        refreshing={refreshing}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 24,
          paddingBottom: 40,
          gap: 24,
        }}
        refreshControl={
          configured ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleManualRefresh}
              tintColor={colors.primaryGold}
            />
          ) : undefined
        }>
        {!configured ? (
          <View className="items-center gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-light-icon-background dark:bg-dark-icon-background">
              <MaterialSymbol name="link" size={18} color={colors.primaryGold} />
            </View>
            <View className="items-center gap-1">
              <Text className="text-center text-base font-semibold leading-snug text-light-text-primary dark:text-dark-text-primary">
                Pluggy não configurada
              </Text>
              <Text className="text-center text-sm leading-5 text-light-text-secondary dark:text-dark-text-secondary">
                Conecte suas credenciais da Pluggy em Integrações para listar seus investimentos.
              </Text>
            </View>
            <View className="w-full pt-1">
              <AppButton
                pill
                label="Ir para Integrações"
                onPress={() => router.push('/integrations')}
              />
            </View>
          </View>
        ) : loading ? (
          <View className="gap-6">
            <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
              <Skeleton width="35%" height={14} borderRadius={6} />
              <Skeleton width="60%" height={28} borderRadius={8} />
              <Skeleton width="100%" height={8} borderRadius={999} />
            </View>
            <View className="gap-2">
              {[0, 1, 2, 3].map((idx) => (
                <View
                  key={idx}
                  className="flex-row items-center justify-between rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
                  <View className="flex-1 gap-2">
                    <Skeleton width="45%" height={16} borderRadius={6} />
                    <Skeleton width="65%" height={12} borderRadius={6} />
                  </View>
                  <Skeleton width={80} height={18} borderRadius={6} />
                </View>
              ))}
            </View>
          </View>
        ) : error ? (
          <View className="items-center gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-light-expense-color/15 dark:bg-dark-expense-color/15">
              <MaterialSymbol name="error" size={18} color={colors.expenseColor} />
            </View>
            <View className="items-center gap-1">
              <Text className="text-center text-base font-semibold leading-snug text-light-text-primary dark:text-dark-text-primary">
                Erro ao carregar investimentos
              </Text>
              <Text className="text-center text-sm leading-5 text-light-text-secondary dark:text-dark-text-secondary">
                {error.message}
              </Text>
            </View>
            <View className="w-full pt-1">
              <AppButton pill label="Tentar novamente" onPress={() => void refetch()} />
            </View>
          </View>
        ) : investments.length === 0 ? (
          <View className="items-center gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-light-icon-background dark:bg-dark-icon-background">
              <MaterialSymbol name="trending_up" size={18} color={colors.textSecondary} />
            </View>
            <View className="items-center gap-1">
              <Text className="text-center text-base font-semibold leading-snug text-light-text-primary dark:text-dark-text-primary">
                Nenhum investimento encontrado
              </Text>
              <Text className="text-center text-sm leading-5 text-light-text-secondary dark:text-dark-text-secondary">
                Não há ativos ativos retornados pelas suas conexões na Pluggy.
              </Text>
            </View>
          </View>
        ) : (
          <>
            <InvestmentSummaryCard
              summary={summary}
              hidden={hidden}
              onPressReports={() => router.push('/investmentsReport')}
            />

            <View className="gap-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
                  Meus ativos
                </Text>
                <Text className="text-label-sm font-medium text-light-text-secondary tabular-nums dark:text-dark-text-secondary">
                  {countText}
                </Text>
              </View>

              <InvestmentFilterChips selected={filter} onSelect={setFilter} />

              <View className="gap-2">
                {filtered.length === 0 ? (
                  <View className="items-center rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
                    <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
                      Nenhum ativo nesta categoria.
                    </Text>
                  </View>
                ) : (
                  filtered.map((item) => (
                    <InvestmentAssetCard
                      key={item.id}
                      investment={item}
                      hidden={hidden}
                      onPress={() =>
                        router.push({
                          pathname: '/investmentDetail',
                          params: { id: item.id },
                        })
                      }
                    />
                  ))
                )}
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </ScreenWrapper>
  );
}
