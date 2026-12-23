import React, { useCallback } from 'react';
import { Pressable, Text, ActivityIndicator } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { SPRING_BOUNCE } from 'constants/animations';
import { MaterialSymbol, type MaterialSymbolName } from 'components/MaterialSymbol';

type ButtonSize = 'full' | 'half' | 'third';
type ButtonVariant = 'primary' | 'danger' | 'ghost';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  size?: ButtonSize;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  icon?: React.ComponentProps<typeof Feather>['name'];
  symbolIcon?: MaterialSymbolName;
  /** Pill shape (fully rounded) with Instrument Sans 13px/600 typography. */
  pill?: boolean;
}

const SIZE_STYLE: Record<ButtonSize, object> = {
  full: { alignSelf: 'stretch' as const },
  half: { flex: 1 },
  third: { flex: 1 },
};

export function AppButton({
  label,
  onPress,
  size = 'full',
  variant = 'primary',
  disabled = false,
  loading = false,
  loadingLabel,
  icon,
  symbolIcon,
  pill = false,
}: AppButtonProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(() => {
    scale.set(withSpring(0.95, SPRING_BOUNCE));
  }, [scale]);

  const handlePressOut = useCallback(() => {
    scale.set(withSpring(1, SPRING_BOUNCE));
  }, [scale]);

  const isDisabled = disabled || loading;

  let bgColor: string = 'transparent';
  if (isDisabled) {
    bgColor = colors.disabled;
  } else if (variant === 'primary') {
    bgColor = colors.primaryGold;
  } else if (variant === 'danger') {
    bgColor = colors.expenseColor;
  }

  let textColor: string = colors.primaryGoldContrast;
  if (variant === 'ghost') {
    textColor = colors.primaryGold;
  } else if (variant === 'danger') {
    textColor = '#fff';
  }

  const borderStyle =
    variant === 'ghost' ? { borderWidth: 1.5, borderColor: colors.primaryGold } : {};

  return (
    <Animated.View style={[SIZE_STYLE[size], animStyle]}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={isDisabled}
        style={[
          {
            backgroundColor: bgColor,
            borderRadius: pill ? 9999 : 16,
            paddingVertical: pill ? 12 : 16,
            paddingHorizontal: pill ? 20 : 16,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            gap: 8,
          },
          borderStyle,
        ]}>
        {loading ? (
          <>
            <ActivityIndicator size="small" color={textColor} />
            {loadingLabel && (
              <Text
                style={{
                  color: textColor,
                  fontSize: pill ? 13 : 17,
                  lineHeight: pill ? 18 : undefined,
                  fontWeight: pill ? '600' : '700',
                }}>
                {loadingLabel}
              </Text>
            )}
          </>
        ) : (
          <>
            {symbolIcon && <MaterialSymbol name={symbolIcon} size={16} color={textColor} />}
            {!symbolIcon && icon && <Feather name={icon} size={18} color={textColor} />}
            <Text
              style={{
                color: textColor,
                fontSize: pill ? 13 : 17,
                lineHeight: pill ? 18 : undefined,
                fontWeight: pill ? '600' : '700',
              }}>
              {label}
            </Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}
