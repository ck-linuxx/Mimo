import React from 'react';
import { Image, type ImageProps, type ImageSourcePropType } from 'react-native';

export interface AppImageProps extends Omit<ImageProps, 'source'> {
  /** Image asset or URI source. */
  source: ImageSourcePropType;
}

/** Reusable image component with default sizing and resize mode, overridable via props. */
export function AppImage({
  source,
  className = 'h-44 w-65',
  resizeMode = 'contain',
  accessibilityIgnoresInvertColors = true,
  ...rest
}: AppImageProps) {
  return (
    <Image
      source={source}
      className={className}
      resizeMode={resizeMode}
      accessibilityIgnoresInvertColors={accessibilityIgnoresInvertColors}
      {...rest}
    />
  );
}
