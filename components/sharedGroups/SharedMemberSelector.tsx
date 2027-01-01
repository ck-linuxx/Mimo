import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from 'themes';
import { darkColors, lightColors } from 'themes/colors';
import type { SharedGroupMember } from 'types';
import { getMemberDisplayName, isMemberActiveAt } from 'utils/sharedGroups/members';

export interface SharedMemberSelectorProps {
  /** All members of the selected shared group. */
  members: SharedGroupMember[];
  /** Currently selected member ID. */
  selectedMemberId: string;
  /** Transaction timestamp in ms used to filter members active at that date. */
  txDateMs: number;
  /** Called when the user selects a member pill. */
  onSelectMember: (memberId: string) => void;
  /** Card heading label. */
  label?: string;
  /** Uses slightly tighter pill padding and uppercase label when true. */
  compact?: boolean;
}

/**
 * Renders selectable member pills filtered to participants active at the transaction date.
 */
export function SharedMemberSelector({
  members,
  selectedMemberId,
  txDateMs,
  onSelectMember,
  label = 'Pessoa que está com esta transação na conta',
  compact = false,
}: SharedMemberSelectorProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const eligibleMembers = members.filter((m) => isMemberActiveAt(m, txDateMs));

  return (
    <View
      className="rounded-xl p-4"
      style={{
        backgroundColor: colors.cardBackground,
        borderWidth: 1,
        borderColor: colors.borderColor,
      }}>
      <Text
        className={
          compact
            ? 'mb-2 text-xs font-bold uppercase tracking-wider'
            : 'mb-2.5 text-sm font-semibold'
        }
        style={{ color: compact ? colors.textSecondary : colors.textPrimary }}>
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {eligibleMembers.map((member) => {
          const selected = selectedMemberId === member.id;
          return (
            <TouchableOpacity
              key={member.id}
              activeOpacity={0.8}
              onPress={() => onSelectMember(member.id)}
              className={
                compact
                  ? 'flex-row items-center gap-1.5 rounded-xl px-3 py-2'
                  : 'flex-row items-center gap-2 rounded-xl px-3.5 py-2.5'
              }
              style={{
                backgroundColor: selected
                  ? member.color + (compact ? '25' : '28')
                  : colors.iconBackground,
                borderWidth: 1.5,
                borderColor: selected ? member.color : colors.borderColor,
              }}>
              <View
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: member.color }}
              />
              <Text
                className={compact ? 'text-xs font-semibold' : 'text-sm font-semibold'}
                style={{
                  color: selected ? member.color : colors.textPrimary,
                }}>
                {getMemberDisplayName(member, 'app')}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
