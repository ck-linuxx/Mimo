/**
 * Global animation constants for react-native-reanimated.
 * Used across buttons, cards, selectors, and modals to ensure
 * consistent fluidity and calibrated physics (60/120 fps).
 */

export const SPRING_BOUNCE = {
  damping: 16,
  stiffness: 450,
  mass: 0.4,
} as const;

export const SPRING_MODAL = {
  damping: 55,
  stiffness: 700,
} as const;

export const TIMING_FAST = {
  duration: 150,
} as const;

export const PRESS_PRESETS = {
  card: { scale: 0.98, opacity: 0.85 },
  button: { scale: 0.95, opacity: 0.85 },
  cta: { scale: 0.94, opacity: 0.8 },
  chip: { scale: 0.94, opacity: 1 },
  link: { scale: 0.96, opacity: 0.75 },
  icon: { scale: 0.9, opacity: 0.75 },
} as const;
