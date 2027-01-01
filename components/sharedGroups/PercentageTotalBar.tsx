import React, { useCallback } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { SPRING_BOUNCE } from 'constants/animations';

interface PercentageTotalBarProps {
  totalPct: number;
  isTotalValid: boolean;
  onEqualize: () => void;
}

/**
 * Header bar showing the current sum of split percentages and an animated "Dividir igualmente" action.
 */
export function PercentageTotalBar({
  totalPct,
  isTotalValid,
  onEqualize,
}: PercentageTotalBarProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const equalBtnScale = useSharedValue(1);

  const equalBtnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: equalBtnScale.value }],
  }));

  const handlePress = useCallback(() => {
    equalBtnScale.set(withSpring(0.95, SPRING_BOUNCE));
    setTimeout(() => {
      equalBtnScale.set(withSpring(1, SPRING_BOUNCE));
    }, 120);
    onEqualize();
  }, [equalBtnScale, onEqualize]);

  return (
    <View className="mb-3 flex-row items-center justify-between">
      <View className="flex-row items-center gap-1.5">
        <Text className="text-xs font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
          Soma:
        </Text>
        <Text
          className={
            isTotalValid
              ? 'text-sm font-bold text-light-income-color dark:text-dark-income-color'
              : 'text-sm font-bold text-light-expense-color dark:text-dark-expense-color'
          }>
          {totalPct.toFixed(2).replace('.', ',')}%
        </Text>
      </View>

      <TouchableOpacity activeOpacity={0.8} onPress={handlePress}>
        <Animated.View
          style={equalBtnStyle}
          className="flex-row items-center gap-1.5 rounded-xl bg-light-primary-gold/20 px-3 py-2 dark:bg-dark-primary-gold/20">
          <Feather name="percent" size={13} color={colors.primaryGold} />
          <Text className="text-xs font-bold text-light-primary-gold dark:text-dark-primary-gold">
            Dividir igualmente
          </Text>
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
}
