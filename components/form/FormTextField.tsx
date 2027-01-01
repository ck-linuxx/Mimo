import React from 'react';
import { TextInput as RNTextInput, View, type TextInputProps } from 'react-native';
import { darkColors, lightColors, useTheme } from 'themes';

export interface FormTextFieldProps
  extends Pick<TextInputProps, 'placeholder' | 'maxLength' | 'autoCorrect'> {
  value: string;
  onChangeText: (text: string) => void;
  /** Destaca a borda em vermelho. */
  hasError?: boolean;
  /** Campo multilinha (altura automática). */
  multiline?: boolean;
  /** `card` (padrão): caixa grande; `inline`: caixa compacta usada dentro de cards. */
  variant?: 'card' | 'inline';
}

/**
 * Caixa de texto padrão de formulários (borda, erro e placeholder temados).
 */
export function FormTextField({
  value,
  onChangeText,
  hasError,
  multiline,
  variant = 'card',
  autoCorrect = false,
  ...rest
}: FormTextFieldProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const border = hasError
    ? 'border-light-expense-color dark:border-dark-expense-color'
    : 'border-light-border-color dark:border-dark-border-color';

  const container =
    variant === 'inline'
      ? `h-[46px] justify-center rounded-xl border ${border} bg-light-icon-background px-3.5 dark:bg-dark-icon-background`
      : multiline
        ? `rounded-2xl border ${border} bg-light-card-background px-4 py-3 dark:bg-dark-card-background`
        : `h-[52px] justify-center rounded-2xl border ${border} bg-light-card-background px-4 dark:bg-dark-card-background`;

  return (
    <View className={container}>
      <RNTextInput
        className={`${variant === 'inline' ? 'text-sm' : 'text-base'} text-light-text-primary dark:text-dark-text-primary`}
        placeholderTextColor={colors.textSecondary}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        autoCorrect={autoCorrect}
        {...rest}
      />
    </View>
  );
}
