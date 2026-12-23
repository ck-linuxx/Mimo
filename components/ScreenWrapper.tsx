import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { darkColors, lightColors, useTheme } from 'themes';
import type { StyleProp, ViewStyle } from 'react-native';

import { useBreakpoint } from 'hooks/useBreakpoint';

/**
 * Total height the floating tab bar occupies from the bottom of the screen:
 *   height: 70  +  marginBottom: 16  +  buffer: 16  = 102
 * Use as paddingBottom in contentContainerStyle of ScrollViews/FlatLists
 * inside screens that display the tab bar.
 */
export const TAB_BAR_HEIGHT = 102;

/**
 * Returns the ideal paddingBottom for tabbed screens.
 * On phones and portrait tablets (where the bar sits at the bottom), returns TAB_BAR_HEIGHT (102).
 * On landscape tablets (notebook mode, where the bar sits on the left side), returns a clean default spacing (24).
 */
export function useTabBarPadding(defaultPadding = 24): number {
  const { isNotebookMode } = useBreakpoint();
  return isNotebookMode ? defaultPadding : TAB_BAR_HEIGHT;
}

interface ScreenWrapperProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * If provided, constrains the inner container's maximum width and centers it on tablets.
   */
  maxWidth?: number;
}

/**
 * Universal screen wrapper. Applies the proper status bar top padding
 * via useSafeAreaInsets, ensuring content is not overlapped.
 *
 * To prevent scrollable content from sitting under the floating tab bar,
 * add `paddingBottom: TAB_BAR_HEIGHT` to the ScrollView's contentContainerStyle.
 */
export function ScreenWrapper({ children, style, contentStyle, maxWidth }: ScreenWrapperProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <View style={[{ flex: 1, paddingTop: insets.top, backgroundColor: colors.background }, style]}>
      {maxWidth ? (
        <View style={[{ flex: 1, width: '100%', maxWidth, alignSelf: 'center' }, contentStyle]}>
          {children}
        </View>
      ) : (
        children
      )}
    </View>
  );
}
