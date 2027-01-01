import React, { useCallback } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { SPRING_BOUNCE } from 'constants/animations';
import type { SharedGroupOverviewItem } from 'hooks/sharedGroups/useSharedGroups';
import { formatCurrency } from 'utils/formatCurrency';
import { getMemberDisplayName } from 'utils/sharedGroups/sharedCalculations';

interface SharedGroupCardProps {
  item: SharedGroupOverviewItem;
  onPress: () => void;
  onArchive?: () => void;
}

/**
 * Standard list card representing a shared expense group with its active participants and monthly totals.
 */
export function SharedGroupCard({ item, onPress, onArchive }: SharedGroupCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const accentColor = item.group.color ?? colors.primaryGold;
  const iconName = (item.group.icon ?? 'users') as React.ComponentProps<typeof Feather>['name'];

  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(() => {
    scale.set(withSpring(0.98, SPRING_BOUNCE));
  }, [scale]);

  const handlePressOut = useCallback(() => {
    scale.set(withSpring(1, SPRING_BOUNCE));
  }, [scale]);

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      className="mb-3">
      <Animated.View
        entering={FadeIn}
        style={animStyle}
        className="rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
        <View className="flex-row items-center justify-between">
          <View className="mr-3 flex-1 flex-row items-center gap-3">
            <View
              className="h-12 w-12 items-center justify-center rounded-xl"
              style={{ backgroundColor: accentColor + '20' }}>
              <Feather name={iconName} size={24} color={accentColor} />
            </View>
            <View className="flex-1">
              <Text
                className="text-base font-bold text-light-text-primary dark:text-dark-text-primary"
                numberOfLines={1}>
                {item.group.name}
              </Text>
              <Text className="mt-0.5 text-sm text-light-text-secondary dark:text-dark-text-secondary">
                {item.activeMembers.length}{' '}
                {item.activeMembers.length === 1 ? 'pessoa ativa' : 'pessoas ativas'}
              </Text>
            </View>
          </View>

          <View className="mr-2 items-end">
            <Text className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
              {formatCurrency(item.currentMonthTotal)}
            </Text>
            <Text className="mt-0.5 text-xs text-light-text-secondary dark:text-dark-text-secondary">
              Sua parte: {formatCurrency(item.currentMonthOwnerQuota)}
            </Text>
          </View>
          {onArchive && (
            <TouchableOpacity
              onPress={onArchive}
              accessibilityLabel="Arquivar grupo"
              className="h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: colors.expenseColor + '18' }}>
              <Feather name="trash-2" size={16} color={colors.expenseColor} />
            </TouchableOpacity>
          )}
        </View>

        <View className="mt-3 flex-row flex-wrap gap-1.5 border-t border-light-border-color pt-3 dark:border-dark-border-color">
          {item.activeMembers.map((member) => {
            const pct = item.currentMonthEffectivePercentages?.[member.id] ?? member.percentage;
            const pctLabel = Number.isInteger(pct)
              ? `${pct.toFixed(0)}%`
              : `${pct.toFixed(2).replace('.', ',')}%`;

            return (
              <View
                key={member.id}
                className="flex-row items-center gap-1.5 rounded-full px-2.5 py-1"
                style={{ backgroundColor: member.color + '20' }}>
                <View className="h-2 w-2 rounded-full" style={{ backgroundColor: member.color }} />
                <Text className="text-xs font-semibold" style={{ color: member.color }}>
                  {getMemberDisplayName(member, 'app')} ({pctLabel})
                </Text>
              </View>
            );
          })}
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
}
