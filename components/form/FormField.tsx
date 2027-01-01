import React from 'react';
import { Text, View } from 'react-native';

export interface FormFieldProps {
  /** Rótulo exibido acima do campo. */
  label: string;
  /** Acrescenta o sufixo "(opcional)" ao rótulo. */
  optional?: boolean;
  /** Mensagem de erro exibida abaixo do conteúdo. */
  error?: string | null;
  /** Texto auxiliar abaixo do rótulo. */
  hint?: string;
  /** Classe para margem inferior do bloco (padrão `mb-6`). */
  className?: string;
  children: React.ReactNode;
}

/**
 * Bloco padrão de formulário: rótulo + conteúdo + mensagem de erro.
 */
export function FormField({
  label,
  optional,
  error,
  hint,
  className = 'mb-6',
  children,
}: FormFieldProps) {
  return (
    <View className={className}>
      <Text
        className={`${hint ? 'mb-1' : 'mb-3'} text-base font-semibold text-light-text-primary dark:text-dark-text-primary`}>
        {label}
        {optional ? (
          <Text className="font-normal text-light-text-secondary dark:text-dark-text-secondary">
            {' (opcional)'}
          </Text>
        ) : null}
      </Text>
      {hint ? (
        <Text className="mb-3 text-xs text-light-text-secondary dark:text-dark-text-secondary">
          {hint}
        </Text>
      ) : null}
      {children}
      {error ? (
        <Text className="mt-1.5 text-xs font-medium text-light-expense-color dark:text-dark-expense-color">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
