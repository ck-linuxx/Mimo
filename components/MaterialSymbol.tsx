import React from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

export type MaterialSymbolName =
  | 'arrow_back'
  | 'visibility'
  | 'visibility_off'
  | 'refresh'
  | 'bar_chart'
  | 'trending_up'
  | 'attach_money'
  | 'apartment'
  | 'public'
  | 'pie_chart'
  | 'layers'
  | 'link'
  | 'error'
  | 'info'
  | 'shield'
  | 'open_in_new'
  | 'chevron_right'
  | 'sync';

interface MaterialSymbolProps {
  name: MaterialSymbolName;
  size?: number;
  color: string;
  style?: StyleProp<TextStyle>;
}

/**
 * Renders Material Symbols Outlined icons via ligatures
 * from the `MaterialSymbolsOutlined_400Regular` font.
 */
export function MaterialSymbol({ name, size = 18, color, style }: MaterialSymbolProps) {
  return (
    <Text
      allowFontScaling={false}
      accessible={false}
      style={[
        {
          fontFamily: 'MaterialSymbolsOutlined',
          fontSize: size,
          lineHeight: size,
          width: size,
          height: size,
          color,
          textAlign: 'center',
          includeFontPadding: false,
          textAlignVertical: 'center',
        },
        style,
      ]}>
      {name}
    </Text>
  );
}

