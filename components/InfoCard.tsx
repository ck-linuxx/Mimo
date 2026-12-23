import React from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

interface InfoCardProps {
  children: React.ReactNode;
  /**
   * Controls the card width inside a flex-row container:
   * - Omitted → takes 100% width (width: '100%')
   * - Provided (e.g., columns={2}) → flex: 1 to split space evenly
   *
   * Usage examples:
   *
   * // Full-width card
   * <InfoCard>...</InfoCard>
   *
   * // Two side-by-side cards at 50/50
   * <View className="flex-row gap-3">
   *   <InfoCard columns={2}>...</InfoCard>
   *   <InfoCard columns={2}>...</InfoCard>
   * </View>
   */
  columns?: number;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

export function InfoCard({ children, columns, style, className }: InfoCardProps) {
  const widthStyle: ViewStyle = columns != null ? { flex: 1 } : { width: '100%' };

  return (
    <View
      className={`bg-light-card-background dark:bg-dark-card-background rounded-2xl p-4 ${className ?? ''}`}
      style={[widthStyle, style]}
    >
      {children}
    </View>
  );
}
