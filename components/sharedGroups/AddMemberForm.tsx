import React from 'react';
import { Text, TextInput as RNTextInput, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { AppButton } from 'components/AppButton';
import { ColorPickerCarousel } from 'components/IconPickerGrid';

interface AddMemberFormProps {
  visible: boolean;
  name: string;
  color: string;
  onOpen: () => void;
  onCancel: () => void;
  onChangeName: (name: string) => void;
  onChangeColor: (color: string) => void;
  onConfirm: () => void;
}

/**
 * Expandable form for adding a new participant inside `ManageMemberPercentagesModal`.
 */
export function AddMemberForm({
  visible,
  name,
  color,
  onOpen,
  onCancel,
  onChangeName,
  onChangeColor,
  onConfirm,
}: AddMemberFormProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  if (!visible) {
    return (
      <TouchableOpacity
        onPress={onOpen}
        activeOpacity={0.8}
        className="mt-3 flex-row items-center justify-center gap-2 rounded-2xl border border-light-border-color bg-light-primary-gold/15 py-3 dark:border-dark-border-color dark:bg-dark-primary-gold/15">
        <Feather name="user-plus" size={16} color={colors.primaryGold} />
        <Text className="text-sm font-bold text-light-primary-gold dark:text-dark-primary-gold">
          Adicionar pessoa
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <View className="mt-3 gap-2.5 rounded-2xl border border-light-border-color bg-light-card-background p-3.5 dark:border-dark-border-color dark:bg-dark-card-background">
      <Text className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary">
        Nova pessoa no grupo
      </Text>
      <View className="h-11 justify-center rounded-xl border border-light-border-color bg-light-icon-background px-3 dark:border-dark-border-color dark:bg-dark-icon-background">
        <RNTextInput
          value={name}
          onChangeText={onChangeName}
          placeholder="Nome da pessoa..."
          placeholderTextColor={colors.textSecondary}
          style={{ fontSize: 14, color: colors.textPrimary }}
        />
      </View>

      <ColorPickerCarousel
        selectedColor={color}
        onSelectColor={onChangeColor}
        colors={colors}
      />

      <View className="flex-row gap-2">
        <AppButton
          label="Cancelar"
          size="half"
          compact
          bgColor={colors.iconBackground}
          textColor={colors.textSecondary}
          borderColor={colors.borderColor}
          onPress={onCancel}
        />
        <AppButton
          label="Adicionar"
          size="half"
          compact
          onPress={onConfirm}
          disabled={!name.trim()}
        />
      </View>
    </View>
  );
}
