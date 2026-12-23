import React, { useCallback, useEffect, useRef, useState } from 'react';
import { InteractionManager, View, Text, StyleSheet } from 'react-native';
import * as echarts from 'echarts/core';
import { PieChart } from 'echarts/charts';
import { LegendComponent, TooltipComponent } from 'echarts/components';
import SvgChart, { SVGRenderer } from '@wuba/react-native-echarts/svgChart';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors } from 'themes/colors';
import { useTheme } from 'themes';

echarts.use([SVGRenderer, PieChart, LegendComponent, TooltipComponent]);

const GENERATED_COLORS = [
  '#6366f1',
  '#f59e0b',
  '#10b981',
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#84cc16',
  '#ec4899',
  '#14b8a6',
  '#a78bfa',
];

export interface DonutChartDataItem {
  name: string;
  value: number;
  /** Optional hex color. If omitted, automatically generated from the palette. */
  color?: string | null;
}

interface DonutChartProps {
  data: DonutChartDataItem[];
  /** Chart height in dp. @default 280 */
  height?: number;
  /** Inner radius (donut effect). @default '40%' */
  innerRadius?: string;
  /** Outer radius. @default '70%' */
  outerRadius?: string;
  /** Shows the legend below the chart. @default true */
  showLegend?: boolean;
  /** Text displayed when data is empty */
  emptyText?: string;
}

export function DonutChart({
  data,
  height = 280,
  innerRadius = '40%',
  outerRadius = '70%',
  showLegend = true,
  emptyText = 'Nenhum dado disponível',
}: DonutChartProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const chartRef = useRef<any>(null);
  const chartInstanceRef = useRef<ReturnType<typeof echarts.init> | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  const buildOption = useCallback(() => {
    const seriesData = data.map((item, index) => ({
      value: item.value,
      name: item.name,
      itemStyle: {
        color: item.color ?? GENERATED_COLORS[index % GENERATED_COLORS.length],
        borderRadius: 4,
        borderWidth: 2,
        borderColor: colors.background,
      },
    }));

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item' as const,
        confine: true,
        backgroundColor: colors.cardBackground,
        borderColor: colors.borderColor,
        borderWidth: 1,
        textStyle: { color: colors.textPrimary, fontSize: 12 },
        formatter: '{b}: {d}%',
      },
      legend: showLegend
        ? {
            orient: 'horizontal' as const,
            bottom: 0,
            left: 'center' as const,
            icon: 'circle',
            itemWidth: 10,
            itemHeight: 10,
            textStyle: {
              color: colors.textSecondary,
              fontSize: 11,
            },
          }
        : undefined,
      series: [
        {
          type: 'pie' as const,
          radius: [innerRadius, outerRadius],
          center: ['50%', showLegend ? '45%' : '50%'],
          data: seriesData,
          label: { show: false },
          labelLine: { show: false },
          emphasis: {
            label: { show: false },
            itemStyle: {
              shadowBlur: 12,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.3)',
            },
          },
          animationType: 'expansion' as const,
          animationDuration: 600,
        },
      ],
    };
  }, [data, innerRadius, outerRadius, showLegend, colors]);

  useEffect(() => {
    if (!chartRef.current || containerWidth === 0) return;

    if (!chartInstanceRef.current) {
      const task = InteractionManager.runAfterInteractions(() => {
        if (!chartRef.current) return;
        chartInstanceRef.current = echarts.init(chartRef.current, 'light', {
          renderer: 'svg',
          width: containerWidth,
          height,
        });
        chartInstanceRef.current.setOption(buildOption(), { notMerge: true });
      });
      return () => task.cancel();
    }

    chartInstanceRef.current.resize({ width: containerWidth, height });
    chartInstanceRef.current.setOption(buildOption(), { notMerge: false, lazyUpdate: true });
  }, [buildOption, containerWidth, height]);

  useEffect(() => {
    return () => {
      chartInstanceRef.current?.dispose();
      chartInstanceRef.current = null;
    };
  }, []);

  return (
    <View
      style={{ height }}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <SvgChart ref={chartRef} />
      {data.length === 0 ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.cardBackground }]}>
          <Feather name="pie-chart" size={48} color={colors.textSecondary} />
          <Text className="text-light-text-secondary dark:text-dark-text-secondary text-sm text-center">
            {emptyText}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
