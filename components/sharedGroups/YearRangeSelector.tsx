import React from 'react';
import { Text, View } from 'react-native';
import { ActionButton } from 'components/ActionButton';

interface YearStepperCardProps {
  label: string;
  year: number;
  disabled?: boolean;
  onStep: (delta: number) => void;
}

function YearStepperCard({ label, year, disabled = false, onStep }: YearStepperCardProps) {
  return (
    <View className="rounded-2xl border border-light-border-color bg-light-icon-background p-3.5 dark:border-dark-border-color dark:bg-dark-icon-background">
      <Text className="mb-2 text-[11px] font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
        {label}
      </Text>
      <View className="flex-row items-center justify-between">
        <ActionButton
          icon="chevron-left"
          iconSize={18}
          onPress={() => onStep(-1)}
          disabled={disabled || year <= 2000}
        />
        <Text className="text-[22px] font-bold text-light-text-primary dark:text-dark-text-primary">
          {year}
        </Text>
        <ActionButton
          icon="chevron-right"
          iconSize={18}
          onPress={() => onStep(1)}
          disabled={disabled || year >= 2100}
        />
      </View>
    </View>
  );
}

interface YearRangeSelectorProps {
  startYear: number;
  endYear: number;
  disabled?: boolean;
  onStepStartYear: (delta: number) => void;
  onStepEndYear: (delta: number) => void;
}

/**
 * Dual year stepper cards (`De` and `Até`) used inside `ExportSharedExcelModal`.
 */
export function YearRangeSelector({
  startYear,
  endYear,
  disabled = false,
  onStepStartYear,
  onStepEndYear,
}: YearRangeSelectorProps) {
  return (
    <View className="mb-3.5 gap-3">
      <YearStepperCard
        label="De (Ano Inicial)"
        year={startYear}
        disabled={disabled}
        onStep={onStepStartYear}
      />
      <YearStepperCard
        label="Até (Ano Final)"
        year={endYear}
        disabled={disabled}
        onStep={onStepEndYear}
      />
    </View>
  );
}
