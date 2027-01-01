import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { ColorPickerCarousel } from 'components/IconPickerGrid';
import { FormTextField } from 'components/form/FormTextField';

interface MemberEditorCardProps {
  /** Título da linha (nome exibido). */
  title: string;
  subtitle: string;
  color: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  /** Valor/placeholder do campo de nome. */
  name: string;
  namePlaceholder: string;
  onChangeName: (name: string) => void;
  onChangeColor: (color: string) => void;
  colorOpen: boolean;
  onToggleColor: () => void;
  /** Percentual exibido em badge (ex.: prévia da divisão igual). */
  percentage?: number;
  hasError?: boolean;
  /** Quando informado, exibe o botão de lixeira. */
  onRemove?: () => void;
}

/**
 * Card editável de participante: avatar colorido, nome/alias, cor e percentual opcional.
 * Usado para o dono ("Eu") e para participantes em criação/edição de grupo.
 */
export function MemberEditorCard({
  title,
  subtitle,
  color,
  icon,
  name,
  namePlaceholder,
  onChangeName,
  onChangeColor,
  colorOpen,
  onToggleColor,
  percentage,
  hasError,
  onRemove,
}: MemberEditorCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const border = hasError
    ? 'border-light-expense-color dark:border-dark-expense-color'
    : 'border-light-border-color dark:border-dark-border-color';

  return (
    <View
      className={`rounded-2xl border ${border} bg-light-card-background p-4 dark:bg-dark-card-background`}>
      <View className="mb-3 flex-row items-center justify-between">
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onToggleColor}
          className="flex-1 flex-row items-center gap-3">
          <View
            className="h-10 w-10 items-center justify-center rounded-xl"
            style={{ backgroundColor: color + '20' }}>
            <Feather name={icon} size={18} color={color} />
          </View>
          <View className="flex-1">
            <Text
              className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary"
              numberOfLines={1}>
              {title}
            </Text>
            <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
              {subtitle}
            </Text>
          </View>
        </TouchableOpacity>

        <View className="flex-row items-center gap-2">
          {percentage !== undefined ? (
            <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: color + '20' }}>
              <Text className="text-xs font-bold" style={{ color }}>
                {percentage.toFixed(2).replace('.', ',')}%
              </Text>
            </View>
          ) : null}
          {onRemove ? (
            <TouchableOpacity
              onPress={onRemove}
              className="h-8 w-8 items-center justify-center rounded-lg bg-light-expense-color/15 dark:bg-dark-expense-color/15">
              <Feather name="trash-2" size={14} color={colors.expenseColor} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <FormTextField
        variant="inline"
        value={name}
        onChangeText={onChangeName}
        placeholder={namePlaceholder}
        hasError={hasError}
      />

      {colorOpen ? (
        <View className="mt-3">
          <ColorPickerCarousel selectedColor={color} onSelectColor={onChangeColor} colors={colors} />
        </View>
      ) : null}
    </View>
  );
}
