import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

interface MemberColorDotProps {
  color: string;
  size?: 'sm' | 'md';
}

/**
 * Small colored circle indicator representing a shared group member.
 */
export function MemberColorDot({ color, size = 'md' }: MemberColorDotProps) {
  const sizeClass = size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2';
  return (
    <View
      className={`${sizeClass} rounded-full`}
      style={{ backgroundColor: color }}
    />
  );
}

interface MemberChipProps {
  label: string;
  color: string;
  size?: 'sm' | 'md';
}

/**
 * Colored pill badge with a dot and member label, used in group cards, selectors, and rows.
 */
export function MemberChip({ label, color, size = 'md' }: MemberChipProps) {
  const padClass = size === 'sm' ? 'px-2 py-0.5 gap-1' : 'px-2.5 py-1 gap-1.5';
  const textClass = size === 'sm' ? 'text-[11px]' : 'text-xs';

  return (
    <View
      className={`flex-row items-center rounded-full ${padClass}`}
      style={{ backgroundColor: color + '20' }}>
      <MemberColorDot color={color} size={size} />
      <Text className={`${textClass} font-semibold`} style={{ color }}>
        {label}
      </Text>
    </View>
  );
}

interface MemberAvatarProps {
  color: string;
  icon?: React.ComponentProps<typeof Feather>['name'];
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Rounded square icon badge tinted with the member's or group's accent color.
 */
export function MemberAvatar({
  color,
  icon = 'user',
  size = 'md',
}: MemberAvatarProps) {
  const boxClass =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : size === 'lg'
        ? 'h-12 w-12 rounded-xl'
        : 'h-10 w-10 rounded-xl';
  const iconSize = size === 'sm' ? 15 : size === 'lg' ? 24 : 18;

  return (
    <View
      className={`${boxClass} items-center justify-center`}
      style={{ backgroundColor: color + '20' }}>
      <Feather name={icon} size={iconSize} color={color} />
    </View>
  );
}
