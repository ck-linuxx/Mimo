import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import SvgChart, { SVGRenderer } from '@wuba/react-native-echarts/svgChart';
import { darkColors, lightColors, useTheme } from 'themes';
import { CHART_FONT_SIZES } from 'constants/chartStyles';
import { Skeleton } from 'components/Skeleton';
import { formatCurrency } from 'utils/formatCurrency';

echarts.use([SVGRenderer, LineChart, GridComponent, TooltipComponent, MarkLineComponent]);

const HIDDEN_VALUE_MASK = '••••';

export interface AreaChartPoint {
  label: string;
  value: number;
}

export interface AreaChartProps {
  data: AreaChartPoint[];
  /** Dashed horizontal reference line (e.g., average price or target). */
  referenceValue?: number | null;
  /** Line and area gradient hex color. Defaults to theme `primaryGold`. */
  color?: string;
  /** Masks tooltip values when privacy mode is active. @default false */
  hidden?: boolean;
  /** Value formatter for the tooltip. @default formatCurrency */
  formatValue?: (value: number) => string;
  /** Component height in dp. @default 150 */
  height?: number;
  /** Shows skeleton placeholder while loading. @default false */
  isLoading?: boolean;
  /** Text displayed when `data` is empty. */
  emptyText?: string;
}

export function AreaChart({
  data,
  referenceValue,
  color,
  hidden = false,
  formatValue = formatCurrency,
  height = 150,
  isLoading = false,
  emptyText = 'Nenhum dado disponível',
}: AreaChartProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const chartRef = useRef<any>(null);
  const chartInstanceRef = useRef<ReturnType<typeof echarts.init> | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  const buildOption = useCallback(() => {
    const values = data.map((d) => d.value);
    const labels = data.map((d) => d.label);
    const lineColor = color ?? colors.primaryGold;

    return {
      backgroundColor: 'transparent',
      animation: true,
      grid: {
        top: 12,
        right: 12,
        bottom: 24,
        left: 12,
        containLabel: false,
      },
      tooltip: {
        trigger: 'axis' as const,
        confine: true,
        backgroundColor: colors.cardBackground,
        borderColor: colors.borderColor,
        borderWidth: 1,
        textStyle: { color: colors.textPrimary, fontSize: CHART_FONT_SIZES.tooltip },
        formatter: (params: any) => {
          const item = Array.isArray(params) ? params[0] : params;
          if (!item) return '';
          const val = hidden ? HIDDEN_VALUE_MASK : formatValue(Number(item.value ?? 0));
          return `${item.axisValue}\n${val}`;
        },
      },
      xAxis: {
        type: 'category' as const,
        boundaryGap: false,
        data: labels,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: colors.textSecondary,
          fontSize: CHART_FONT_SIZES.axisCompact,
          interval: Math.max(0, Math.floor(labels.length / 4) - 1),
        },
      },
      yAxis: {
        type: 'value' as const,
        scale: true,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitNumber: 2,
        splitLine: {
          lineStyle: { color: colors.borderColor, type: 'dashed' as const },
        },
      },
      series: [
        {
          type: 'line' as const,
          data: values,
          smooth: 0.25,
          showSymbol: false,
          symbol: 'circle',
          symbolSize: 6,
          itemStyle: { color: lineColor },
          lineStyle: { color: lineColor, width: 2.5 },
          areaStyle: {
            color: {
              type: 'linear' as const,
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: `${lineColor}38` },
                { offset: 1, color: `${lineColor}00` },
              ],
            },
          },
          markLine:
            referenceValue !== null && referenceValue !== undefined
              ? {
                  silent: true,
                  symbol: 'none',
                  label: { show: false },
                  lineStyle: { color: colors.textSecondary, type: 'dashed' as const, width: 1 },
                  data: [{ yAxis: referenceValue }],
                }
              : undefined,
        },
      ],
    };
  }, [color, colors, data, formatValue, hidden, referenceValue]);

  useEffect(() => {
    if (isLoading || !chartRef.current || containerWidth === 0 || data.length === 0) return;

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
  }, [buildOption, containerWidth, data.length, height, isLoading, theme]);

  if (isLoading) {
    return <Skeleton width="100%" height={height} borderRadius={12} />;
  }

  if (data.length === 0) {
    return (
      <View style={{ height }} className="items-center justify-center">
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
