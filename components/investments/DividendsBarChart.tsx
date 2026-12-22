import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import * as echarts from 'echarts/core';
import { BarChart as EBarChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import SvgChart, { SVGRenderer } from '@wuba/react-native-echarts/svgChart';
import { darkColors, lightColors, useTheme } from 'themes';
import { CHART_FONT_SIZES } from 'constants/chartStyles';
import { formatCurrency } from 'utils/formatCurrency';
import { HIDDEN_MASK } from 'utils/investments/format';
import type { MonthTotal } from 'utils/investments/investments';

echarts.use([SVGRenderer, EBarChart, GridComponent, TooltipComponent]);

interface DividendsBarChartProps {
  months: MonthTotal[];
  hidden?: boolean;
  height?: number;
  emptyText?: string;
}

export function DividendsBarChart({
  months,
  hidden = false,
  height = 140,
  emptyText = 'Nenhum provento nos últimos 3 meses',
}: DividendsBarChartProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const chartRef = useRef<any>(null);
  const chartInstanceRef = useRef<ReturnType<typeof echarts.init> | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  const hasData = months.some((m) => m.value > 0);

  const buildOption = useCallback(() => {
    const lastIdx = months.length - 1;
    return {
      backgroundColor: 'transparent',
      animation: true,
      grid: {
        top: 24,
        right: 8,
        bottom: 24,
        left: 8,
      },
      tooltip: {
        trigger: 'axis' as const,
        confine: true,
        axisPointer: { type: 'shadow' as const },
        backgroundColor: colors.cardBackground,
        borderColor: colors.borderColor,
        borderWidth: 1,
        textStyle: { color: colors.textPrimary, fontSize: CHART_FONT_SIZES.tooltip },
        formatter: (params: any) => {
          const item = Array.isArray(params) ? params[0] : params;
          if (!item) return '';
          const val = hidden ? HIDDEN_MASK : formatCurrency(Number(item.value ?? 0));
          return `${item.name}: ${val}`;
        },
      },
      xAxis: {
        type: 'category' as const,
        data: months.map((m) => m.label),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: colors.textSecondary,
          fontSize: CHART_FONT_SIZES.label,
        },
      },
      yAxis: {
        type: 'value' as const,
        show: false,
      },
      series: [
        {
          type: 'bar' as const,
          barMaxWidth: 36,
          data: months.map((m, idx) => ({
            value: m.value,
            itemStyle: {
              color: idx === lastIdx ? colors.incomeColor : colors.iconBackground,
              borderRadius: [6, 6, 0, 0],
            },
          })),
          label: {
            show: true,
            position: 'top' as const,
            color: colors.textSecondary,
            fontSize: CHART_FONT_SIZES.label,
            formatter: (p: any) => {
              const v = Number(p.value ?? 0);
              if (v <= 0) return '';
              return hidden ? '••' : v.toFixed(0);
            },
          },
        },
      ],
    };
  }, [colors, hidden, months]);

  useEffect(() => {
    if (!chartRef.current || containerWidth === 0 || !hasData) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.dispose();
      chartInstanceRef.current = null;
    }

    const chart = echarts.init(chartRef.current, 'light', {
      renderer: 'svg',
      width: containerWidth,
      height,
    });
    chartInstanceRef.current = chart;
    chart.setOption(buildOption());

    return () => {
      chart.dispose();
      chartInstanceRef.current = null;
    };
  }, [buildOption, containerWidth, hasData, height, theme]);

  if (!hasData) {
    return (
      <View style={{ height: 84 }} className="items-center justify-center">
        <Text className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
          {emptyText}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={{ height }}
      onLayout={(e) => {
        const w = Math.floor(e.nativeEvent.layout.width);
        if (w > 0 && w !== containerWidth) setContainerWidth(w);
      }}>
      {containerWidth > 0 && <SvgChart ref={chartRef} />}
    </View>
  );
}
