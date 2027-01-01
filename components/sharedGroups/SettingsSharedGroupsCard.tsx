import React, { useCallback } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { SPRING_BOUNCE } from 'constants/animations';
import type { SharedGroupOverviewItem } from 'hooks/sharedGroups/useSharedGroups';
import { MemberAvatar } from 'components/sharedGroups/MemberAvatar';
import { formatCurrency } from 'utils/formatCurrency';
import { formatMemberCount } from 'utils/sharedGroups/sharedFormatters';

function SharedGroupSettingsItem({ item }: { item: SharedGroupOverviewItem }) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();
  const accentColor = item.group.color ?? colors.primaryGold;
  const iconName = (item.group.icon ??
    'users') as React.ComponentProps<typeof Feather>['name'];

  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePressIn = useCallback(() => {
    scale.value = withSpring(0.97, SPRING_BOUNCE);
  }, [scale]);
  const handlePressOut = useCallback(() => {
    scale.value = withSpring(1, SPRING_BOUNCE);
  }, [scale]);

  return (
    <TouchableOpacity
      onPress={() => router.push(`/(stack)/sharedGroupDetail?id=${item.group.id}`)}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={1}
      className="mb-3">
      <Animated.View
        className="flex-row items-center rounded-2xl bg-light-icon-background p-4 dark:bg-dark-icon-background"
        style={[animStyle, { borderWidth: 1, borderColor: colors.borderColor }]}>
        <View className="mr-3">
          <MemberAvatar color={accentColor} icon={iconName} size="md" />
        </View>
        <View className="flex-1">
          <Text
            className="text-sm font-semibold"
            style={{ color: colors.textPrimary }}
            numberOfLines={1}>
            {item.group.name}
          </Text>
          <Text className="mt-0.5 text-xs" style={{ color: colors.textSecondary }}>
            {formatMemberCount(item.activeMembers.length, 'short')} · Sua parte:{' '}
            {formatCurrency(item.currentMonthOwnerQuota)}
          </Text>
        </View>
        <View className="mr-2 items-end">
          <Text className="text-sm font-bold" style={{ color: colors.textPrimary }}>
            {formatCurrency(item.currentMonthTotal)}
          </Text>
          <Text className="text-xs" style={{ color: colors.textSecondary }}>
            total mês
          </Text>
        </View>
        <Feather name="chevron-right" size={16} color={colors.disabled} />
      </Animated.View>
    </TouchableOpacity>
  );
}

interface SettingsSharedGroupsCardProps {
  items: SharedGroupOverviewItem[];
  loading: boolean;
}

/**
 * Renders the shared groups tab content (loading, empty state, and group rows) inside `SettingsScreen`.
 */
export function SettingsSharedGroupsCard({
  items,
  loading,
}: SettingsSharedGroupsCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  if (loading) {
    return (
      <View className="items-center py-6">
        <ActivityIndicator color={colors.primaryGold} />
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View className="items-center py-6">
        <Feather name="users" size={32} color={colors.disabled} />
        <Text className="mt-2 text-center text-sm text-light-text-secondary dark:text-dark-text-secondary">
          Nenhum grupo compartilhado cadastrado
        </Text>
      </View>
    );
  }

  return (
    <>
      {items.map((groupItem) => (
        <SharedGroupSettingsItem key={groupItem.group.id} item={groupItem} />
      ))}
    </>
  );
}
