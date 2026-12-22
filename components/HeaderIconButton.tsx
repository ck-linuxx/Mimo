import React from 'react';
import { Pressable } from 'react-native';
import Animated from 'react-native-reanimated';
import { PRESS_PRESETS } from 'constants/animations';
import { usePressAnimation } from 'hooks/usePressAnimation';
import { MaterialSymbol, type MaterialSymbolName } from 'components/MaterialSymbol';

interface HeaderIconButtonProps {
  icon: MaterialSymbolName;
  onPress: () => void;
  accessibilityLabel: string;
  color: string;
  disabled?: boolean;
}

export function HeaderIconButton({
  icon,
  onPress,
  accessibilityLabel,
  color,
  disabled = false,
}: HeaderIconButtonProps) {
  const { animStyle, onPressIn, onPressOut } = usePressAnimation({
    scaleTo: PRESS_PRESETS.icon.scale,
    opacityTo: PRESS_PRESETS.icon.opacity,
  });

  return (
    <Animated.View style={animStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        className="h-9 w-9 items-center justify-center rounded-full border border-light-border-color bg-light-icon-background dark:border-dark-border-color dark:bg-dark-icon-background">
        <MaterialSymbol name={icon} size={18} color={color} />
      </Pressable>
    </Animated.View>
  );
}
