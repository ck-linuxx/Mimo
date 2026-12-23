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
import { DonutChart, type DonutChartDataItem } from 'components/charts/DonutChart';
import { formatCurrency } from 'utils/formatCurrency';
import { mask } from 'utils/investments/format';
import type { InvestmentClass } from 'utils/investments/investments';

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

  const classColors: Record<InvestmentClass, string> = useMemo(
    () => ({
      fixed_income: colors.primaryGold,
      fii: colors.incomeColor,
      stock: colors.secondaryGold,
      etf: colors.textSecondary,
      fund: colors.expenseColor,
      other: colors.disabled,
    }),
    [colors]
  );

  const donutData: DonutChartDataItem[] = useMemo(
    () =>
      summary.allocation.map((slice) => ({
        name: slice.label,
        value: Number(slice.value.toFixed(2)),
        color: classColors[slice.cls],
      })),
    [classColors, summary.allocation]
  );

  const classesLabel =
    summary.allocation.length === 1 ? '1 classe' : `${summary.allocation.length} classes`;

  return (
    <ScreenWrapper maxWidth={448}>
      <InvestmentHeader
        title="Investimentos"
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
        {!configured && (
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
        )}

        {configured && loading && (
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
        )}

        {configured && !loading && error && (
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
        )}

        {configured && !loading && !error && investments.length === 0 && (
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
        )}

        {configured && !loading && !error && investments.length > 0 && (
          <>
            <InvestmentSummaryCard summary={summary} hidden={hidden} />

            <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
                  Alocação por classe
                </Text>
                <Text className="text-label-sm font-medium tabular-nums text-light-text-secondary dark:text-dark-text-secondary">
                  {classesLabel}
                </Text>
              </View>

              <DonutChart
                data={donutData}
                height={190}
                innerRadius="55%"
                outerRadius="80%"
                showLegend={false}
                emptyText="Sem ativos na carteira"
              />
              <View className="gap-2 pt-1">
                {summary.allocation.map((slice) => (
                  <View key={slice.cls} className="flex-row items-center justify-between gap-2">
                    <View className="min-w-0 flex-1 flex-row items-center gap-2">
                      <View
                        style={{ backgroundColor: classColors[slice.cls] }}
                        className="h-2.5 w-2.5 rounded-full"
                      />
                      <Text
                        numberOfLines={1}
                        className="text-xs leading-4 text-light-text-primary dark:text-dark-text-primary">
                        {slice.label}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <Text className="text-label-sm font-medium tabular-nums text-light-text-secondary dark:text-dark-text-secondary">
                        {mask(formatCurrency(slice.value), hidden)}
                      </Text>
                      <Text className="text-body-sm font-semibold tabular-nums text-light-text-primary dark:text-dark-text-primary">
                        {Math.round(slice.percent)}%
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <View className="gap-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
                  Meus ativos
                </Text>
                <Text className="text-label-sm font-medium tabular-nums text-light-text-secondary dark:text-dark-text-secondary">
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
