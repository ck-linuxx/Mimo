import React from 'react';
import { View, StyleProp, ViewStyle } from 'react-native';
import { useBreakpoint } from 'hooks/useBreakpoint';

export interface ResponsiveContainerProps {
  children: React.ReactNode;
  /**
   * Pre-configured maximum width preset:
   * - 'content': dashboards, reports, tables (max 1120px landscape / 840px portrait)
   * - 'form': forms, focused screens, settings (max 640px)
   * - 'full': no width constraint
   * @default 'content'
   */
  type?: 'content' | 'form' | 'full';
  /**
   * Overrides the maximum width in pixels on tablets.
   */
  maxWidth?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Responsive container that centers and constrains content width on tablets,
 * keeping 100% width on phones without any changes.
 */
export function ResponsiveContainer({
  children,
  type = 'content',
  maxWidth,
  style,
}: ResponsiveContainerProps) {
  const { isTablet, contentMaxWidth, formMaxWidth } = useBreakpoint();

  if (!isTablet || type === 'full') {
    return <View style={[{ width: '100%' }, style]}>{children}</View>;
  }

  let computedMaxWidth = contentMaxWidth;
  if (maxWidth !== undefined) {
    computedMaxWidth = maxWidth;
  } else if (type === 'form') {
    computedMaxWidth = formMaxWidth;
  }

  return (
    <View
      style={[
        {
          width: '100%',
          maxWidth: computedMaxWidth,
          alignSelf: 'center',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
