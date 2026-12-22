/**
 * Shim for expo-media-library/ExpoMediaLibraryNext.
 *
 * expo-media-library@57.0.4 renamed the native module to 'ExpoMediaLibraryNext',
 * but this version may not be available in Expo Go SDK 57 (registered as 'ExpoMediaLibrary').
 *
 * This shim tries both names and returns {} as a safe fallback.
 */
import { requireOptionalNativeModule } from 'expo-modules-core';

const ExpoMediaLibraryNext =
  requireOptionalNativeModule('ExpoMediaLibraryNext') ??
  requireOptionalNativeModule('ExpoMediaLibrary') ??
  {};

export default ExpoMediaLibraryNext;
