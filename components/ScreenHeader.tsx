import React from 'react';
import { Text, View } from 'react-native';
import { ActionButton } from 'components/ActionButton';

interface ScreenHeaderProps {
  title: string;
  onBack: () => void;
  rightActions?: React.ReactNode;
  /** Number of 40px action buttons on the right, used to keep the title centered. */
  rightActionCount?: number;
}

export function ScreenHeader({
  title,
  onBack,
  rightActions,
  rightActionCount = 0,
}: ScreenHeaderProps) {
  const sideWidth = rightActionCount > 1 ? rightActionCount * 40 + (rightActionCount - 1) * 8 : 40;

  return (
    <View className="flex-row items-center justify-between px-5 pb-4 pt-2">
      <View style={{ width: sideWidth }} className="flex-row items-center">
        <ActionButton icon="chevron-left" onPress={onBack} accessibilityLabel="Voltar" />
      </View>

      <Text
        numberOfLines={1}
        className="min-w-0 flex-1 px-2 text-center text-xl font-bold text-light-text-primary dark:text-dark-text-primary">
        {title}
      </Text>

      <View style={{ width: sideWidth }} className="flex-row items-center justify-end gap-2">
        {rightActions}
      </View>
    </View>
  );
}
