import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import type { SharedGroupMember } from 'types';
import { getMemberDisplayName } from 'utils/sharedGroups/members';

interface SharedTransactionBadgeProps {
  consolidatedSharedGroupId?: string | null;
  sharedMember?: SharedGroupMember | null;
}

/**
 * Inline pills rendered in `TransactionItem` for consolidated shared-group bills ("Rateio")
 * and/or the member responsible for paying the bill.
 */
export function SharedTransactionBadge({
  consolidatedSharedGroupId,
  sharedMember,
}: SharedTransactionBadgeProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <>
      {consolidatedSharedGroupId ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            backgroundColor: colors.primaryGold + '22',
            paddingHorizontal: 6,
            paddingVertical: 1.5,
            borderRadius: 6,
          }}>
          <Feather name="users" size={9} color={colors.primaryGold} />
          <Text style={{ color: colors.primaryGold, fontSize: 10, fontWeight: '700' }}>
            Rateio
          </Text>
        </View>
      ) : null}
      {sharedMember ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            backgroundColor: sharedMember.color + '22',
            paddingHorizontal: 6,
            paddingVertical: 1.5,
            borderRadius: 6,
          }}>
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: sharedMember.color,
            }}
          />
          <Text
            style={{
              color: sharedMember.color,
              fontSize: 10,
              fontWeight: '700',
            }}>
            {getMemberDisplayName(sharedMember, 'app')}
          </Text>
        </View>
      ) : null}
    </>
  );
}

interface SharedMemberDetailRowProps {
  sharedMember: SharedGroupMember;
}

/**
 * Metadata row rendered inside `TransactionDetailsModal` showing the responsible member.
 */
export function SharedMemberDetailRow({ sharedMember }: SharedMemberDetailRowProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <>
      <View className="h-[1px] bg-light-icon-background dark:bg-dark-icon-background" />
      <View className="flex-row items-center py-3">
        <View className="mr-3 h-10 w-10 items-center justify-center rounded-[10px] bg-light-icon-background dark:bg-dark-icon-background">
          <Feather name="user" size={18} color={colors.textSecondary} />
        </View>
        <View className="flex-1">
          <Text className="text-[11px] uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
            Responsável na Conta
          </Text>
          <Text className="mt-0.5 text-[15px] font-semibold text-light-text-primary dark:text-dark-text-primary">
            {getMemberDisplayName(sharedMember, 'app')}
          </Text>
        </View>
      </View>
    </>
  );
}
