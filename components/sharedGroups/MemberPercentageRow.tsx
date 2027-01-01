import React from 'react';
import { Text, TextInput as RNTextInput, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { AppButton } from 'components/AppButton';
import { ColorPickerCarousel } from 'components/IconPickerGrid';
import { MemberAvatar } from 'components/sharedGroups/MemberAvatar';
import type { SharedGroupMember } from 'types';
import { getMemberDisplayName } from 'utils/sharedGroups/members';

interface MemberPercentageRowProps {
  member: SharedGroupMember;
  pctValue: string;
  onChangePct: (value: string) => void;
  canArchive: boolean;
  isEditing: boolean;
  editText: string;
  editColor: string;
  onChangeEditText: (text: string) => void;
  onChangeEditColor: (color: string) => void;
  onToggleEdit: () => void;
  onCommitEdit: () => void;
  onArchive: () => void;
}

/**
 * Row for a single active member inside `ManageMemberPercentagesModal`,
 * supporting percentage input, inline name/alias/color editing, and archiving.
 */
export function MemberPercentageRow({
  member,
  pctValue,
  onChangePct,
  canArchive,
  isEditing,
  editText,
  editColor,
  onChangeEditText,
  onChangeEditColor,
  onToggleEdit,
  onCommitEdit,
  onArchive,
}: MemberPercentageRowProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const displayName = getMemberDisplayName(member, 'app');

  return (
    <View className="rounded-2xl border border-light-border-color bg-light-card-background p-3.5 dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-2.5">
          <MemberAvatar
            color={member.color}
            icon={member.isOwner ? 'user-check' : 'user'}
            size="md"
          />
          <View className="flex-1">
            <Text
              className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary"
              numberOfLines={1}>
              {displayName}
            </Text>
            {member.isOwner && !member.alias && (
              <Text className="mt-0.5 text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
                Toque no lápis para definir seu nome
              </Text>
            )}
          </View>
        </View>

        <View className="flex-row items-center gap-1.5">
          <View className="h-10 flex-row items-center rounded-xl border border-light-border-color bg-light-icon-background px-2.5 dark:border-dark-border-color dark:bg-dark-icon-background">
            <RNTextInput
              value={pctValue}
              onChangeText={onChangePct}
              keyboardType="decimal-pad"
              selectTextOnFocus
              style={{
                width: 54,
                textAlign: 'right',
                fontSize: 14,
                fontWeight: '700',
                color: colors.textPrimary,
                paddingVertical: 0,
              }}
              placeholder="0,00"
              placeholderTextColor={colors.textSecondary}
            />
            <Text className="ml-1 text-xs font-bold text-light-text-secondary dark:text-dark-text-secondary">
              %
            </Text>
          </View>

          <TouchableOpacity
            onPress={onToggleEdit}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            className="h-9 w-9 items-center justify-center rounded-xl bg-light-icon-background dark:bg-dark-icon-background">
            <Feather name="edit-2" size={14} color={colors.primaryGold} />
          </TouchableOpacity>

          {canArchive && (
            <TouchableOpacity
              onPress={onArchive}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              className="h-9 w-9 items-center justify-center rounded-xl bg-light-expense-color/15 dark:bg-dark-expense-color/15">
              <Feather name="archive" size={14} color={colors.expenseColor} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isEditing && (
        <View className="mt-3 gap-2.5 border-t border-light-border-color pt-3 dark:border-dark-border-color">
          <Text className="text-xs font-semibold text-light-text-secondary dark:text-dark-text-secondary">
            {member.isOwner
              ? 'Seu nome real / Alias (usado na tela e no Excel)'
              : 'Nome do participante'}
          </Text>
          <View className="h-11 justify-center rounded-xl border border-light-border-color bg-light-icon-background px-3 dark:border-dark-border-color dark:bg-dark-icon-background">
            <RNTextInput
              value={editText}
              onChangeText={onChangeEditText}
              placeholder={member.isOwner ? 'Digite seu nome...' : 'Nome da pessoa...'}
              placeholderTextColor={colors.textSecondary}
              style={{ fontSize: 14, color: colors.textPrimary }}
            />
          </View>

          <Text className="text-xs font-semibold text-light-text-secondary dark:text-dark-text-secondary">
            Cor da pessoa
          </Text>
          <ColorPickerCarousel
            selectedColor={editColor}
            onSelectColor={onChangeEditColor}
            colors={colors}
          />

          <AppButton
            label="Aplicar nome e cor"
            compact
            onPress={onCommitEdit}
          />
        </View>
      )}
    </View>
  );
}
