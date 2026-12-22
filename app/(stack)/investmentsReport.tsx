import React, { useCallback, useMemo, useRef } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { usePluggyInvestments } from 'hooks/pluggy/usePluggyInvestments';
import { useInvestmentsReport } from 'hooks/brapi/useInvestmentsReport';
import { usePrivacyMode } from 'hooks/usePrivacyMode';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { Skeleton } from 'components/Skeleton';
import { DonutChart, type DonutChartDataItem } from 'components/charts/DonutChart';
import { InvestmentHeader } from 'components/investments/InvestmentHeader';
import { BrapiStatusBanner } from 'components/investments/BrapiStatusBanner';
import { AreaChart } from 'components/charts/AreaChart';
import { DividendsBarChart } from 'components/investments/DividendsBarChart';
import { formatCurrency } from 'utils/formatCurrency';
import { formatPercent, formatSignedCurrency, mask } from 'utils/investments/format';
import { seriesChangePercent, type InvestmentClass } from 'utils/investments/investments';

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

const REFRESH_THROTTLE_MS = 15_000;

export default function InvestmentsReportScreen() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();

  const { investments, summary, loading: loadingInv, refetch: refetchInv } = usePluggyInvestments();
  const {
    data: report,
    loading: loadingReport,
    refetch: refetchReport,
  } = useInvestmentsReport(investments, summary.total);
  const { hidden, toggle: togglePrivacy } = usePrivacyMode();

  const lastRefreshRef = useRef(0);

  useFocusEffect(
    useCallback(() => {
      void refetchInv();
    }, [refetchInv])
  );

  const handleRefresh = useCallback(() => {
    const now = Date.now();
    if (now - lastRefreshRef.current < REFRESH_THROTTLE_MS) return;
    lastRefreshRef.current = now;
    void refetchInv();
    void refetchReport();
  }, [refetchInv, refetchReport]);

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

  const evolutionPoints = useMemo(() => {
    if (!report?.evolution) return [];
    return report.evolution.map((p) => {
      const d = new Date(p.date);
      return {
        label: `${String(d.getDate()).padStart(2, '0')} ${MONTHS_SHORT[d.getMonth()]}`,
        value: p.value,
      };
    });
  }, [report]);

  const quarterChange = useMemo(
    () => (report?.evolution ? seriesChangePercent(report.evolution) : null),
    [report]
  );

  const evolutionDelta = useMemo(() => {
    const evo = report?.evolution;
    if (!evo || evo.length < 2) return null;
    return evo[evo.length - 1].value - evo[0].value;
  }, [report]);

  const monthlyStats = useMemo(() => {
    const months = report?.monthly ?? [];
    if (months.length === 0) return { avg: 0, last: 0 };
    const total = months.reduce((a, m) => a + m.value, 0);
    return {
      avg: total / months.length,
      last: months[months.length - 1]?.value ?? 0,
    };
  }, [report]);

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
        title="Relatórios"
        subtitle="Evolução e alocação da carteira"
        onBack={() => router.back()}
        hidden={hidden}
        onTogglePrivacy={togglePrivacy}
        onRefresh={handleRefresh}
        refreshing={loadingReport}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 24,
          paddingBottom: 40,
          gap: 24,
        }}>
        <View className="flex-row items-center justify-between">
          <View className="rounded-full border border-light-primary-gold bg-light-primary-gold/20 px-3.5 py-1.5 dark:border-dark-primary-gold dark:bg-dark-primary-gold/20">
            <Text className="text-caption font-semibold text-light-text-primary dark:text-dark-primary-gold">
              Últimos 3 meses
            </Text>
          </View>
          {quarterChange !== null && (
            <Text
              className={`text-label-sm font-medium tabular-nums ${
                quarterChange >= 0
                  ? 'text-light-income-color dark:text-dark-income-color'
                  : 'text-light-expense-color dark:text-dark-expense-color'
              }`}>
              {formatPercent(quarterChange, true)} no trimestre
            </Text>
          )}
        </View>

        <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
          <View className="flex-row items-start justify-between gap-3">
            <View className="min-w-0 flex-1 gap-1">
              <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
                Evolução do patrimônio
              </Text>
              <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
                Estimado com as posições atuais
              </Text>
            </View>
            <View className="items-end gap-1">
              <Text className="text-kpi-sm font-semibold text-light-text-primary tabular-nums dark:text-dark-text-primary">
                {mask(formatCurrency(summary.total), hidden)}
              </Text>
              {evolutionDelta !== null && (
                <Text
                  className={`text-label-sm font-medium tabular-nums ${
                    evolutionDelta >= 0
                      ? 'text-light-income-color dark:text-dark-income-color'
                      : 'text-light-expense-color dark:text-dark-expense-color'
                  }`}>
                  {mask(formatSignedCurrency(evolutionDelta), hidden)}
                </Text>
              )}
            </View>
          </View>

          {loadingInv || loadingReport ? (
            <Skeleton width="100%" height={150} borderRadius={12} />
          ) : report?.blocked.history && evolutionPoints.length === 0 ? (
            <BrapiStatusBanner error={report.blocked.history} context="Evolução" />
          ) : (
            <AreaChart
              data={evolutionPoints}
              hidden={hidden}
              emptyText="Sem histórico disponível para estimar a evolução"
            />
          )}
        </View>

        <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
          <View className="flex-row items-start justify-between gap-3">
            <View className="min-w-0 flex-1 gap-1">
              <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
                Rendimento mensal
              </Text>
              <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
                Média de {mask(formatSignedCurrency(monthlyStats.avg), hidden)} / mês
              </Text>
            </View>
            {monthlyStats.last > 0 && (
              <Text className="text-kpi-sm font-semibold text-light-income-color tabular-nums dark:text-dark-income-color">
                {mask(formatSignedCurrency(monthlyStats.last), hidden)}
              </Text>
            )}
          </View>

          {loadingInv || loadingReport ? (
            <Skeleton width="100%" height={130} borderRadius={12} />
          ) : report?.blocked.dividends && monthlyStats.avg === 0 ? (
            <BrapiStatusBanner error={report.blocked.dividends} context="Proventos" />
          ) : (
            <DividendsBarChart months={report?.monthly ?? []} hidden={hidden} />
          )}
        </View>

        <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
              Alocação por classe
            </Text>
            <Text className="text-label-sm font-medium text-light-text-secondary tabular-nums dark:text-dark-text-secondary">
              {classesLabel}
            </Text>
          </View>

          {loadingInv ? (
            <Skeleton width="100%" height={180} borderRadius={12} />
          ) : (
            <>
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
                      <Text className="text-label-sm font-medium text-light-text-secondary tabular-nums dark:text-dark-text-secondary">
                        {mask(formatCurrency(slice.value), hidden)}
                      </Text>
                      <Text className="text-body-sm font-semibold text-light-text-primary tabular-nums dark:text-dark-text-primary">
                        {Math.round(slice.percent)}%
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}
