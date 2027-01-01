import React, { useCallback } from 'react';
import { Pressable, Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { SPRING_BOUNCE } from 'constants/animations';

interface AnimatedPillActionProps {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  onPress: () => void;
  variant: 'goldTint' | 'iconBg';
  primaryGold: string;
}

/**
 * Compact animated pill button with `SPRING_BOUNCE` press feedback,
 * used in shared group detail cards for secondary actions.
 */
export function AnimatedPillAction({
  icon,
  label,
  onPress,
  variant,
  primaryGold,
}: AnimatedPillActionProps) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(() => {
    scale.set(withSpring(0.94, SPRING_BOUNCE));
  }, [scale]);

  const handlePressOut = useCallback(() => {
    scale.set(withSpring(1, SPRING_BOUNCE));
  }, [scale]);

  return (
    <Animated.View style={animStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel={label}
        className={
          variant === 'goldTint'
            ? 'flex-row items-center gap-1.5 rounded-xl bg-light-primary-gold/20 px-3.5 py-2.5 dark:bg-dark-primary-gold/20'
            : 'flex-row items-center gap-1.5 rounded-xl bg-light-icon-background px-3.5 py-2.5 dark:bg-dark-icon-background'
        }>
        <Feather name={icon} size={14} color={primaryGold} />
        <Text className="text-xs font-bold text-light-primary-gold dark:text-dark-primary-gold">
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}
