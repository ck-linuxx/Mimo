import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

interface GroupPreviewHeaderProps {
  name: string;
  icon: string;
  color: string;
  /** Quando informado, exibe "N participante(s)". */
  participantCount?: number;
}

/**
 * Cabeçalho de pré-visualização do grupo (ícone colorido, nome e contagem de participantes).
 */
export function GroupPreviewHeader({
  name,
  icon,
  color,
  participantCount,
}: GroupPreviewHeaderProps) {
  const trimmed = name.trim();
  return (
    <View className="mb-8 items-center">
      <View
        className="mb-3 h-24 w-24 items-center justify-center rounded-3xl"
        style={{ backgroundColor: color + '25' }}>
        <Feather name={icon as React.ComponentProps<typeof Feather>['name']} size={40} color={color} />
      </View>
      <Text
        className={
          trimmed
            ? 'text-center text-lg font-semibold text-light-text-primary dark:text-dark-text-primary'
            : 'text-center text-lg font-semibold text-light-text-secondary dark:text-dark-text-secondary'
        }>
        {trimmed || 'Nome do grupo'}
      </Text>
      {participantCount !== undefined ? (
        <Text className="mt-1 text-sm text-light-text-secondary dark:text-dark-text-secondary">
          {participantCount} {participantCount === 1 ? 'participante' : 'participantes'}
        </Text>
      ) : null}
    </View>
  );
}
