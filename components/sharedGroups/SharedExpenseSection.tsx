import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from 'themes';
import { darkColors, lightColors } from 'themes/colors';
import type { SharedGroup, SharedGroupMember } from 'types';
import type { SharedGroupOverviewItem } from 'hooks/sharedGroups/useSharedGroups';
import { setSelectionCallback } from 'utils/selectionStore';
import { SharedMemberSelector } from './SharedMemberSelector';

export interface SharedExpenseSectionProps {
  isShared: boolean;
  onToggleShared: (next: boolean) => void;
  selectedGroup: SharedGroup | null;
  sharedGroupId: string;
  onSelectGroup: (group: SharedGroup) => void;
  groupMembers: SharedGroupMember[];
  selectedMemberId: string;
  onSelectMember: (memberId: string) => void;
  txDateMs: number;
  hasGroupError?: boolean;
  toggleTitle?: string;
  toggleSubtitle?: string;
  memberLabel?: string;
  compact?: boolean;
}

/**
 * Renders the shared-expense toggle, group selector (via selectionStore), and member selector.
 */
export function SharedExpenseSection({
  isShared,
  onToggleShared,
  selectedGroup,
  sharedGroupId,
  onSelectGroup,
  groupMembers,
  selectedMemberId,
  onSelectMember,
  txDateMs,
  hasGroupError = false,
  toggleTitle = 'Transação compartilhada (Grupo)',
  toggleSubtitle = 'Inclui no rateio do grupo (propaga automaticamente em parcelas e recorrências)',
  memberLabel,
  compact = false,
}: SharedExpenseSectionProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();

  return (
    <View className="gap-3">
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => onToggleShared(!isShared)}
        className="flex-row items-center rounded-xl p-4"
        style={{
          backgroundColor: colors.cardBackground,
          borderWidth: 1,
          borderColor: isShared ? colors.primaryGold : colors.borderColor,
        }}>
        <View
          className="mr-3 h-5 w-5 items-center justify-center rounded"
          style={{
            backgroundColor: isShared ? colors.primaryGold : 'transparent',
            borderWidth: 2,
            borderColor: isShared ? colors.primaryGold : colors.borderColor,
          }}>
          {isShared && (
            <Feather
              name="check"
              size={compact ? 13 : 14}
              color={colors.primaryGoldContrast}
            />
          )}
        </View>
        <View className="flex-1">
          <Text
            className={compact ? 'text-sm font-semibold' : 'text-base font-medium'}
            style={{ color: colors.textPrimary }}>
            {toggleTitle}
          </Text>
          <Text className="mt-0.5 text-xs" style={{ color: colors.textSecondary }}>
            {toggleSubtitle}
          </Text>
        </View>
        <Feather
          name="users"
          size={compact ? 16 : 18}
          color={isShared ? colors.primaryGold : colors.textSecondary}
        />
      </TouchableOpacity>

      {isShared && (
        <View className="gap-3">
          <TouchableOpacity
            className="flex-row items-center justify-between rounded-xl p-4"
            style={{
              backgroundColor: colors.cardBackground,
              borderWidth: 1,
              borderColor: hasGroupError ? colors.expenseColor : colors.borderColor,
            }}
            activeOpacity={compact ? 0.75 : 0.7}
            onPress={() => {
              setSelectionCallback<SharedGroup>('sharedGroup', (grp) => {
                onSelectGroup(grp);
              });
              router.push({
                pathname: '/(stack)/sharedGroupSelect',
                params: { selectedId: sharedGroupId },
              });
            }}>
            {selectedGroup ? (
              <View className="flex-row items-center gap-3">
                <View
                  className={
                    compact
                      ? 'h-9 w-9 items-center justify-center rounded-lg'
                      : 'h-10 w-10 items-center justify-center rounded-lg'
                  }
                  style={{
                    backgroundColor: (selectedGroup.color ?? colors.primaryGold) + '20',
                  }}>
                  <Feather
                    name={
                      (selectedGroup.icon ??
                        'users') as React.ComponentProps<typeof Feather>['name']
                    }
                    size={compact ? 18 : 20}
                    color={selectedGroup.color ?? colors.primaryGold}
                  />
                </View>
                <View>
                  <Text
                    className={compact ? 'text-sm font-semibold' : 'text-base font-medium'}
                    style={{ color: colors.textPrimary }}>
                    {selectedGroup.name}
                  </Text>
                  {!compact && (
                    <Text className="text-xs" style={{ color: colors.textSecondary }}>
                      Grupo selecionado
                    </Text>
                  )}
                </View>
              </View>
            ) : (
              <View className="flex-row items-center gap-3">
                {!compact && (
                  <View
                    className="h-10 w-10 items-center justify-center rounded-lg"
                    style={{ backgroundColor: colors.iconBackground }}>
                    <Feather name="users" size={20} color={colors.textSecondary} />
                  </View>
                )}
                <Text
                  className={compact ? 'text-sm' : 'text-base'}
                  style={{ color: colors.textSecondary }}>
                  Selecionar grupo compartilhado
                </Text>
              </View>
            )}
            <Feather
              name="chevron-right"
              size={compact ? 18 : 20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          {selectedGroup && groupMembers.length > 0 && (
            <SharedMemberSelector
              members={groupMembers}
              selectedMemberId={selectedMemberId}
              txDateMs={txDateMs}
              onSelectMember={onSelectMember}
              label={memberLabel}
              compact={compact}
            />
          )}
        </View>
      )}
    </View>
  );
}

export interface ImportSharedGroupSectionProps {
  groups: SharedGroupOverviewItem[];
  isShared: boolean;
  selectedGroupId: string | null;
  onToggleShared: (next: boolean) => void;
  onSelectGroupId: (groupId: string) => void;
  subtitle?: string;
  compact?: boolean;
}

/**
 * Renders the shared-group opt-in toggle and horizontal group chips for import modals.
 */
export function ImportSharedGroupSection({
  groups,
  isShared,
  selectedGroupId,
  onToggleShared,
  onSelectGroupId,
  subtitle = 'Será vinculada automaticamente ao participante "Eu"',
  compact = false,
}: ImportSharedGroupSectionProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  if (groups.length === 0) return null;

  return (
    <View className="mb-2">
      <TouchableOpacity
        activeOpacity={compact ? 0.8 : 0.75}
        onPress={() => onToggleShared(!isShared)}
        className="flex-row items-center rounded-xl p-3"
        style={{
          backgroundColor: colors.iconBackground,
          borderWidth: compact ? 1 : 1.5,
          borderColor: isShared ? colors.primaryGold : colors.borderColor,
        }}>
        <View
          className="mr-3 h-5 w-5 items-center justify-center rounded"
          style={{
            backgroundColor: isShared ? colors.primaryGold : 'transparent',
            borderWidth: 2,
            borderColor: isShared ? colors.primaryGold : colors.borderColor,
          }}>
          {isShared && (
            <Feather name="check" size={13} color={colors.primaryGoldContrast} />
          )}
        </View>
        <View className="flex-1">
          <Text
            className={
              compact
                ? 'text-xs font-bold text-light-text-primary dark:text-dark-text-primary'
                : 'text-sm font-semibold text-light-text-primary dark:text-dark-text-primary'
            }>
            Importar para grupo compartilhado
          </Text>
          <Text
            className={
              compact
                ? 'text-[11px] text-light-text-secondary dark:text-dark-text-secondary'
                : 'text-xs text-light-text-secondary dark:text-dark-text-secondary'
            }>
            {subtitle}
          </Text>
        </View>
      </TouchableOpacity>

      {isShared && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingTop: 10 }}>
          {groups.map((sg) => {
            const selected = selectedGroupId === sg.group.id;
            const gColor = sg.group.color ?? colors.primaryGold;
            return (
              <TouchableOpacity
                key={sg.group.id}
                onPress={() => onSelectGroupId(sg.group.id)}
                className="flex-row items-center gap-1.5 rounded-xl px-3 py-2"
                style={{
                  backgroundColor: selected ? gColor + '25' : colors.iconBackground,
                  borderWidth: 1,
                  borderColor: selected ? gColor : colors.borderColor,
                }}>
                <Feather name="users" size={12} color={gColor} />
                <Text
                  className="text-xs font-semibold"
                  style={{ color: selected ? gColor : colors.textPrimary }}>
                  {sg.group.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}
