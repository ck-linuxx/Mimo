import React, { useCallback, useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { useInvestmentById } from 'hooks/pluggy/usePluggyInvestments';
import { useBrapiHistory, useBrapiQuote } from 'hooks/brapi/useBrapiAsset';
import { usePrivacyMode } from 'hooks/usePrivacyMode';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { Skeleton } from 'components/Skeleton';
import { InvestmentHeader } from 'components/investments/InvestmentHeader';
import { BrapiStatusBanner } from 'components/investments/BrapiStatusBanner';
import { AreaChart } from 'components/charts/AreaChart';
import { formatCurrency } from 'utils/formatCurrency';
import {
  formatPercent,
  formatQuantity,
  formatSignedCurrency,
  mask,
} from 'utils/investments/format';
import { CLASS_SUBTITLE, seriesChangePercent } from 'utils/investments/investments';

const MONTHS_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function formatPointLabel(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS_SHORT[d.getMonth()]}`;
}

export default function InvestmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { isTablet } = useBreakpoint();
  const router = useRouter();

  const { investment, loading: loadingInv, refetch: refetchInv } = useInvestmentById(id);
  const { hidden, toggle: togglePrivacy } = usePrivacyMode();

  const ticker = investment?.ticker ?? null;

  const quoteQuery = useBrapiQuote(ticker);
  const historyQuery = useBrapiHistory(ticker);
  const currentPrice = quoteQuery.quote?.price ?? investment?.unitPrice ?? null;

  useFocusEffect(
    useCallback(() => {
      void refetchInv();
    }, [refetchInv])
  );

  const chartData = useMemo(
    () => historyQuery.points.map((p) => ({ label: formatPointLabel(p.date), value: p.close })),
    [historyQuery.points]
  );

  const periodChange = useMemo(
    () => seriesChangePercent(historyQuery.points.map((p) => ({ value: p.close }))),
    [historyQuery.points]
  );

  const subtitle = useMemo(() => {
    if (!investment) return '';
    const parts: string[] = [];
    if (investment.issuer) parts.push(investment.issuer);
    parts.push(CLASS_SUBTITLE[investment.cls]);
    return parts.join(' · ');
  }, [investment]);

  const hasProfit = investment !== null && investment.profit !== null;
  const isPositive = (investment?.profit ?? 0) >= 0;

  return (
    <ScreenWrapper maxWidth={448}>
      <InvestmentHeader
        title={investment?.title ?? 'Detalhe do ativo'}
        subtitle={subtitle}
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
        {loadingInv ? (
          <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
            <Skeleton width="40%" height={14} borderRadius={6} />
            <Skeleton width="60%" height={28} borderRadius={8} />
            <Skeleton width="100%" height={40} borderRadius={8} />
          </View>
        ) : !investment ? (
          <View className="items-center rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
            <Text className="text-sm leading-5 text-light-text-secondary dark:text-dark-text-secondary">
              Ativo não encontrado na carteira.
            </Text>
          </View>
        ) : (
          <>
            <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
              <View className="flex-row items-start justify-between gap-3">
                <View className="min-w-0 flex-1 gap-1">
                  <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
                    Posição atual
                  </Text>
                  <Text
                    className={`${isTablet ? 'text-title-lg' : 'text-title-md'} font-semibold text-light-text-primary tabular-nums dark:text-dark-text-primary`}>
                    {mask(formatCurrency(investment.balance), hidden)}
                  </Text>
                </View>

                {hasProfit && (
                  <View className="items-end gap-1">
                    <Text
                      className={`text-kpi-sm font-semibold tabular-nums ${
                        isPositive
                          ? 'text-light-income-color dark:text-dark-income-color'
                          : 'text-light-expense-color dark:text-dark-expense-color'
                      }`}>
                      {mask(formatSignedCurrency(investment.profit), hidden)}
                    </Text>
                    {investment.profitPercent !== null && (
                      <Text
                        className={`text-label-sm font-medium tabular-nums ${
                          isPositive
                            ? 'text-light-income-color dark:text-dark-income-color'
                            : 'text-light-expense-color dark:text-dark-expense-color'
                        }`}>
                        {formatPercent(investment.profitPercent, true)}
                      </Text>
                    )}
                  </View>
                )}
              </View>

              <View className="flex-row justify-between gap-3 border-t border-light-border-color pt-3 dark:border-dark-border-color">
                <View className="flex-1 gap-1">
                  <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
                    Cotas
                  </Text>
                  <Text className="text-body-sm font-semibold text-light-text-primary tabular-nums dark:text-dark-text-primary">
                    {mask(formatQuantity(investment.quantity), hidden)}
                  </Text>
                </View>
                <View className="flex-1 items-end gap-1">
                  <Text className="text-caption font-medium text-light-text-secondary dark:text-dark-text-secondary">
                    Cotação atual
                  </Text>
                  <Text className="text-body-sm font-semibold text-light-text-primary tabular-nums dark:text-dark-text-primary">
                    {currentPrice !== null ? mask(formatCurrency(currentPrice), hidden) : '—'}
                  </Text>
                </View>
              </View>
            </View>

            {ticker ? (
              <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
                <View className="gap-1">
                  <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
                    Comportamento da cota
                  </Text>
                  <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
                    Últimos 3 meses
                  </Text>
                </View>

                {historyQuery.loading ? (
                  <Skeleton width="100%" height={140} borderRadius={12} />
                ) : historyQuery.error ? (
                  <BrapiStatusBanner error={historyQuery.error} context="Histórico" />
                ) : (
                  <>
                    <AreaChart
                      data={chartData}
                      hidden={hidden}
                      emptyText="Sem histórico disponível"
                    />
                    <View className="flex-row items-center justify-between pt-1">
                      <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
                        Fechamento semanal
                      </Text>
                      {periodChange !== null && (
                        <Text
                          className={`text-label-sm font-medium tabular-nums ${
                            periodChange >= 0
                              ? 'text-light-income-color dark:text-dark-income-color'
                              : 'text-light-expense-color dark:text-dark-expense-color'
                          }`}>
                          {formatPercent(periodChange, true)} no período
                        </Text>
                      )}
                    </View>
                  </>
                )}
              </View>
            ) : (
              <View className="gap-1 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
                <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
                  Informações do ativo
                </Text>
                <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
                  Ativos sem código negociado em bolsa exibem apenas os dados de posição fornecidos
                  pela Pluggy.
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </ScreenWrapper>
  );
}
