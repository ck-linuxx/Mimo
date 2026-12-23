import React, { useEffect } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { PRESS_PRESETS, TIMING_FAST } from 'constants/animations';
import { usePressAnimation } from 'hooks/usePressAnimation';
import type { InvestmentCategory } from 'utils/investments/investments';

export type InvestmentFilter = 'all' | InvestmentCategory;

const CHIPS: { key: InvestmentFilter; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'renda-fixa', label: 'Renda Fixa' },
  { key: 'variavel', label: 'FIIs & Ações' },
];

interface ChipProps {
  label: string;
  active: boolean;
  onPress: () => void;
}

function FilterChip({ label, active, onPress }: ChipProps) {
  const activeOpacity = useSharedValue(active ? 1 : 0.85);
  const { animStyle: pressStyle, onPressIn, onPressOut } = usePressAnimation({
    scaleTo: PRESS_PRESETS.chip.scale,
    opacityTo: PRESS_PRESETS.chip.opacity,
  });

  useEffect(() => {
    activeOpacity.set(withTiming(active ? 1 : 0.85, TIMING_FAST));
  }, [active, activeOpacity]);

  const opacityStyle = useAnimatedStyle(() => ({
    opacity: activeOpacity.value,
  }));

  const chipContainerClass = active
    ? 'border-light-primary-gold bg-light-primary-gold/20 dark:border-dark-primary-gold dark:bg-dark-primary-gold/20'
    : 'border-light-border-color bg-light-card-background dark:border-dark-border-color dark:bg-dark-card-background';
  const chipTextClass = active
    ? 'font-semibold text-light-text-primary dark:text-dark-primary-gold'
    : 'font-medium text-light-text-secondary dark:text-dark-text-secondary';

  return (
    <Animated.View style={[pressStyle, opacityStyle]}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        className={`rounded-full border px-3.5 py-2 ${chipContainerClass}`}>
        <Text className={`text-caption ${chipTextClass}`}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

interface InvestmentFilterChipsProps {
  selected: InvestmentFilter;
  onSelect: (filter: InvestmentFilter) => void;
}

export function InvestmentFilterChips({ selected, onSelect }: InvestmentFilterChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}>
      {CHIPS.map((chip) => (
        <FilterChip
          key={chip.key}
          label={chip.label}
          active={selected === chip.key}
          onPress={() => onSelect(chip.key)}
        />
      ))}
    </ScrollView>
  );
}
