import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { darkColors, lightColors, useTheme } from 'themes';
import { PRESS_PRESETS } from 'constants/animations';
import { usePressAnimation } from 'hooks/usePressAnimation';
import { MaterialSymbol, type MaterialSymbolName } from 'components/MaterialSymbol';
import { formatCurrency } from 'utils/formatCurrency';
import { formatQuantity, formatSignedCurrency, mask } from 'utils/investments/format';
import { CLASS_ICON, CLASS_SUBTITLE, type Investment } from 'utils/investments/investments';

interface InvestmentAssetCardProps {
  investment: Investment;
  hidden: boolean;
  onPress: () => void;
}

export function InvestmentAssetCard({ investment, hidden, onPress }: InvestmentAssetCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const { animStyle, onPressIn, onPressOut } = usePressAnimation({
    scaleTo: PRESS_PRESETS.card.scale,
    opacityTo: PRESS_PRESETS.card.opacity,
  });

  const iconName = (CLASS_ICON[investment.cls] ?? 'layers') as MaterialSymbolName;
  const iconColor = investment.category === 'renda-fixa' ? colors.primaryGold : colors.incomeColor;

  const subtitleParts: string[] = [];
  if (investment.quantity !== null && investment.quantity > 0) {
    subtitleParts.push(hidden ? '••••' : formatQuantity(investment.quantity));
  } else if (investment.issuer) {
    subtitleParts.push(investment.issuer);
  }
  subtitleParts.push(CLASS_SUBTITLE[investment.cls]);

  const hasProfit = investment.profit !== null;
  const isPositive = (investment.profit ?? 0) >= 0;
  const profitColorClass = isPositive
    ? 'text-light-income-color dark:text-dark-income-color'
    : 'text-light-expense-color dark:text-dark-expense-color';

  return (
    <Animated.View style={animStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel={`Ver detalhes de ${investment.title}`}
        className="flex-row items-center justify-between gap-3 rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View
            className="h-12 w-12 items-center justify-center rounded-xl"
            style={{ backgroundColor: iconColor + '20' }}>
            <MaterialSymbol name={iconName} size={24} color={iconColor} />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            <Text
              numberOfLines={1}
              className="text-sm font-semibold leading-5 text-light-text-primary dark:text-dark-text-primary">
              {investment.title}
            </Text>
            <Text
              numberOfLines={1}
              className="text-xs leading-4 text-light-text-secondary dark:text-dark-text-secondary">
              {subtitleParts.join(' · ')}
            </Text>
          </View>
        </View>

        <View className="items-end gap-1">
          <Text className="text-kpi-sm font-semibold text-light-text-primary tabular-nums dark:text-dark-text-primary">
            {mask(formatCurrency(investment.balance), hidden)}
          </Text>
          {hasProfit && (
            <Text className={`text-label-sm font-medium tabular-nums ${profitColorClass}`}>
              {mask(formatSignedCurrency(investment.profit), hidden)}
            </Text>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}
