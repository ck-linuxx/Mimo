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
import { MemberAvatar, MemberChip } from 'components/sharedGroups/MemberAvatar';
import { SharedGroupSummaryRow } from 'components/sharedGroups/SharedGroupSummaryRow';
import { getMemberDisplayName } from 'utils/sharedGroups/members';
import {
  formatMemberCount,
  formatPercentageLabel,
} from 'utils/sharedGroups/sharedFormatters';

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
            <MemberAvatar color={accentColor} icon={iconName} size="lg" />
            <View className="flex-1">
              <Text
                className="text-base font-bold text-light-text-primary dark:text-dark-text-primary"
                numberOfLines={1}>
                {item.group.name}
              </Text>
              <Text className="mt-0.5 text-sm text-light-text-secondary dark:text-dark-text-secondary">
                {formatMemberCount(item.activeMembers.length, 'active')}
              </Text>
            </View>
          </View>

          <SharedGroupSummaryRow
            totalAmount={item.currentMonthTotal}
            ownerQuotaAmount={item.currentMonthOwnerQuota}
          />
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
            return (
              <MemberChip
                key={member.id}
                label={`${getMemberDisplayName(member, 'app')} (${formatPercentageLabel(pct)})`}
                color={member.color}
              />
            );
          })}
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
}
