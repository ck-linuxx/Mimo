import { useCallback } from 'react';
import {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { PRESS_PRESETS, SPRING_BOUNCE, TIMING_FAST } from 'constants/animations';

export interface UsePressAnimationOptions {
  scaleTo?: number;
  opacityTo?: number;
}

/**
 * Provides Reanimated press feedback (`animStyle`, `onPressIn`, `onPressOut`)
 * using shared spring/timing constants.
 */
export function usePressAnimation({
  scaleTo = PRESS_PRESETS.card.scale,
  opacityTo = PRESS_PRESETS.card.opacity,
}: UsePressAnimationOptions = {}) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const onPressIn = useCallback(() => {
    scale.set(withSpring(scaleTo, SPRING_BOUNCE));
    if (opacityTo < 1) {
      opacity.set(withTiming(opacityTo, TIMING_FAST));
    }
  }, [opacity, opacityTo, scale, scaleTo]);

  const onPressOut = useCallback(() => {
    scale.set(withSpring(1, SPRING_BOUNCE));
    if (opacityTo < 1) {
      opacity.set(withTiming(1, TIMING_FAST));
    }
  }, [opacity, opacityTo, scale]);

  return { animStyle, onPressIn, onPressOut };
}
