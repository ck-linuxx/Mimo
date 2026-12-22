import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { AreaChart } from 'components/charts/AreaChart';
import { BrapiStatusBanner } from 'components/investments/BrapiStatusBanner';
import { Skeleton } from 'components/Skeleton';
import { useBrapiHistory } from 'hooks/brapi/useBrapiAsset';
import { formatPercent } from 'utils/investments/format';
import { seriesChangePercent } from 'utils/investments/investments';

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

interface InvestmentHistoryCardProps {
  ticker: string | null;
  hidden: boolean;
}

export function InvestmentHistoryCard({ ticker, hidden }: InvestmentHistoryCardProps) {
  const historyQuery = useBrapiHistory(ticker);

  const chartData = useMemo(
    () => historyQuery.points.map((p) => ({ label: formatPointLabel(p.date), value: p.close })),
    [historyQuery.points]
  );

  const periodChange = useMemo(
    () => seriesChangePercent(historyQuery.points.map((p) => ({ value: p.close }))),
    [historyQuery.points]
  );

  if (!ticker) {
    return (
      <View className="gap-1 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
        <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
          Informações do ativo
        </Text>
        <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
          Ativos sem código negociado em bolsa exibem apenas os dados de posição fornecidos pela
          Pluggy.
        </Text>
      </View>
    );
  }

  const periodChangeColorClass =
    periodChange !== null && periodChange >= 0
      ? 'text-light-income-color dark:text-dark-income-color'
      : 'text-light-expense-color dark:text-dark-expense-color';

  const renderBody = () => {
    if (historyQuery.loading) {
      return <Skeleton width="100%" height={140} borderRadius={12} />;
    }

    if (historyQuery.error) {
      return <BrapiStatusBanner error={historyQuery.error} context="Histórico" />;
    }

    return (
      <>
        <AreaChart data={chartData} hidden={hidden} emptyText="Sem histórico disponível" />
        <View className="flex-row items-center justify-between pt-1">
          <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
            Fechamento semanal
          </Text>
          {periodChange !== null && (
            <Text className={`text-label-sm font-medium tabular-nums ${periodChangeColorClass}`}>
              {formatPercent(periodChange, true)} no período
            </Text>
          )}
        </View>
      </>
    );
  };

  return (
    <View className="gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="gap-1">
        <Text className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
          Comportamento da cota
        </Text>
        <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
          Últimos 3 meses
        </Text>
      </View>

      {renderBody()}
    </View>
  );
}
