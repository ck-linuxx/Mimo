import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import type { SharedGroupOverviewItem } from 'hooks/sharedGroups/useSharedGroups';
import { MemberAvatar, MemberChip } from 'components/sharedGroups/MemberAvatar';
import { formatCurrency } from 'utils/formatCurrency';
import { getMemberDisplayName } from 'utils/sharedGroups/members';
import { formatMemberCount } from 'utils/sharedGroups/sharedFormatters';

interface SharedGroupSelectItemProps {
  item: SharedGroupOverviewItem;
  isSelected: boolean;
}

/**
 * List item row rendered inside `SharedGroupSelectScreen` via `EntitySelector`.
 */
export function SharedGroupSelectItem({
  item,
  isSelected,
}: SharedGroupSelectItemProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const color = item.group.color ?? colors.primaryGold;
  const iconName = (item.group.icon ??
    'users') as React.ComponentProps<typeof Feather>['name'];

  return (
    <View className="p-4">
      <View className="flex-row items-center gap-3">
        <MemberAvatar color={color} icon={iconName} size="md" />
        <View className="flex-1">
          <Text
            className="text-base font-semibold text-light-text-primary dark:text-dark-text-primary"
            numberOfLines={1}>
            {item.group.name}
          </Text>
          <Text className="mt-0.5 text-xs text-light-text-secondary dark:text-dark-text-secondary">
            {formatMemberCount(item.activeMembers.length, 'short')} · Mês atual:{' '}
            {formatCurrency(item.currentMonthTotal)}
          </Text>
        </View>
        {isSelected && (
          <Feather name="check" size={18} color={colors.primaryGold} />
        )}
      </View>

      <View className="mt-2.5 flex-row flex-wrap gap-1.5">
        {item.activeMembers.map((m) => (
          <MemberChip
            key={m.id}
            label={getMemberDisplayName(m, 'app')}
            color={m.color}
            size="sm"
          />
        ))}
      </View>
    </View>
  );
}
