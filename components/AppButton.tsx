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
  /** Compact 40px toolbar style. */
  compact?: boolean;
  /** Optional color overrides for custom toolbar actions. */
  bgColor?: string;
  textColor?: string;
  borderColor?: string;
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
  compact = false,
  bgColor: customBgColor,
  textColor: customTextColor,
  borderColor: customBorderColor,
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

  let bgColor: string = customBgColor ?? 'transparent';
  if (!customBgColor) {
    if (isDisabled) {
      bgColor = colors.disabled;
    } else if (variant === 'primary') {
      bgColor = colors.primaryGold;
    } else if (variant === 'danger') {
      bgColor = colors.expenseColor;
    }
  }

  let textColor: string = customTextColor ?? colors.primaryGoldContrast;
  if (!customTextColor) {
    if (variant === 'ghost') {
      textColor = colors.primaryGold;
    } else if (variant === 'danger') {
      textColor = '#fff';
    }
  }

  let borderStyle: object = {};
  if (customBorderColor) {
    borderStyle = { borderWidth: 1, borderColor: customBorderColor };
  } else if (variant === 'ghost') {
    borderStyle = { borderWidth: 1.5, borderColor: colors.primaryGold };
  }

  let borderRadius = 16;
  let paddingVertical = 16;
  let paddingHorizontal = 16;
  let fontSize = 17;
  let fontWeight: '600' | '700' = '700';
  let iconSize = 18;
  let gap = 8;

  if (compact) {
    borderRadius = 12;
    paddingVertical = 0;
    paddingHorizontal = 12;
    fontSize = 13;
    iconSize = 15;
    gap = 6;
  } else if (pill) {
    borderRadius = 9999;
    paddingVertical = 12;
    paddingHorizontal = 20;
    fontSize = 13;
    fontWeight = '600';
  }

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
            borderRadius,
            height: compact ? 40 : undefined,
            paddingVertical,
            paddingHorizontal,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            gap,
            opacity: compact && isDisabled ? 0.6 : 1,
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
                  fontSize,
                  lineHeight: pill ? 18 : undefined,
                  fontWeight,
                }}>
                {loadingLabel}
              </Text>
            )}
          </>
        ) : (
          <>
            {symbolIcon && <MaterialSymbol name={symbolIcon} size={16} color={textColor} />}
            {!symbolIcon && icon && <Feather name={icon} size={iconSize} color={textColor} />}
            <Text
              style={{
                color: textColor,
                fontSize,
                lineHeight: pill ? 18 : undefined,
                fontWeight,
              }}
              numberOfLines={compact ? 1 : undefined}>
              {label}
            </Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}
