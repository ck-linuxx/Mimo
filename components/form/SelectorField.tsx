import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';

export interface SelectorFieldProps {
  /** Texto quando nada está selecionado (ex.: "Selecionar categoria"). */
  placeholder: string;
  /** Ícone Feather do estado vazio. */
  placeholderIcon: React.ComponentProps<typeof Feather>['name'];
  /** Título do item selecionado; `undefined` mostra o placeholder. */
  selectedLabel?: string;
  /** Linha secundária do item selecionado. */
  selectedSubLabel?: string;
  /** Ícone do item selecionado (ex.: `<Feather/>` ou `<EntityIcon/>`). */
  selectedIcon?: React.ReactNode;
  /** Cor de fundo (hex) do quadrado do ícone selecionado. */
  selectedColor?: string | null;
  onPress: () => void;
  /** Quando informado e há seleção, mostra o link "Remover…". */
  onClear?: () => void;
  clearLabel?: string;
}

/**
 * Linha "ícone + texto + chevron" que abre uma tela de seleção, com opção de remover.
 */
export function SelectorField({
  placeholder,
  placeholderIcon,
  selectedLabel,
  selectedSubLabel,
  selectedIcon,
  selectedColor,
  onPress,
  onClear,
  clearLabel = 'Remover',
}: SelectorFieldProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const hasSelection = selectedLabel !== undefined;

  return (
    <View>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onPress}
        className="flex-row items-center justify-between rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
        {hasSelection ? (
          <View className="flex-row items-center gap-3">
            <View
              className="h-10 w-10 items-center justify-center rounded-lg"
              style={{ backgroundColor: (selectedColor ?? colors.primaryGold) + '20' }}>
              {selectedIcon}
            </View>
            <View>
              <Text className="text-base font-medium text-light-text-primary dark:text-dark-text-primary">
                {selectedLabel}
              </Text>
              {selectedSubLabel ? (
                <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                  {selectedSubLabel}
                </Text>
              ) : null}
            </View>
          </View>
        ) : (
          <View className="flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-lg bg-light-icon-background dark:bg-dark-icon-background">
              <Feather name={placeholderIcon} size={20} color={colors.textSecondary} />
            </View>
            <Text className="text-base text-light-text-secondary dark:text-dark-text-secondary">
              {placeholder}
            </Text>
          </View>
        )}
        <Feather name="chevron-right" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
      {hasSelection && onClear ? (
        <TouchableOpacity
          className="mt-2 flex-row items-center gap-2 px-1"
          activeOpacity={0.7}
          onPress={onClear}>
          <Feather name="x-circle" size={14} color={colors.textSecondary} />
          <Text className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
            {clearLabel}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
