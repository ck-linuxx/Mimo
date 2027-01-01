import React, { useCallback, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { SPRING_BOUNCE } from 'constants/animations';
import { AppButton } from 'components/AppButton';
import { ModalShell } from 'components/form/ModalShell';
import { YearRangeSelector } from 'components/sharedGroups/YearRangeSelector';

interface ExportSharedExcelModalProps {
  visible: boolean;
  groupName: string;
  minAvailableYear: number;
  maxAvailableYear: number;
  exporting?: boolean;
  onConfirm: (startYear: number, endYear: number) => void;
  onClose: () => void;
}

/**
 * Modal allowing the user to select the `De` (start year) and `Até` (end year) range
 * before generating and sharing the annual Excel workbook.
 */
export function ExportSharedExcelModal({
  visible,
  groupName,
  minAvailableYear,
  maxAvailableYear,
  exporting = false,
  onConfirm,
  onClose,
}: ExportSharedExcelModalProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const safeMaxYear = Math.max(minAvailableYear, maxAvailableYear);
  const [startYear, setStartYear] = useState(minAvailableYear);
  const [endYear, setEndYear] = useState(safeMaxYear);

  const syncKey = `${visible}::${minAvailableYear}::${safeMaxYear}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (visible) {
      setStartYear(minAvailableYear);
      setEndYear(safeMaxYear);
    }
  }

  const quickScale = useSharedValue(1);
  const quickStyle = useAnimatedStyle(() => ({
    transform: [{ scale: quickScale.value }],
  }));

  const stepStartYear = useCallback(
    (delta: number) => {
      const next = Math.max(2000, Math.min(2100, startYear + delta));
      setStartYear(next);
      if (next > endYear) {
        setEndYear(next);
      }
    },
    [startYear, endYear]
  );

  const stepEndYear = useCallback(
    (delta: number) => {
      const next = Math.max(2000, Math.min(2100, endYear + delta));
      setEndYear(next);
      if (next < startYear) {
        setStartYear(next);
      }
    },
    [startYear, endYear]
  );

  const handleSelectAvailableRange = useCallback(() => {
    quickScale.set(withSpring(0.95, SPRING_BOUNCE));
    setTimeout(() => {
      quickScale.set(withSpring(1, SPRING_BOUNCE));
    }, 120);
    setStartYear(minAvailableYear);
    setEndYear(safeMaxYear);
  }, [minAvailableYear, safeMaxYear, quickScale]);

  const yearCount = Math.max(1, endYear - startYear + 1);
  const isRangeTooLarge = yearCount > 15;

  return (
    <ModalShell
      visible={visible}
      onClose={onClose}
      title="Exportar para Excel"
      subtitle={groupName}
      disabled={exporting}
      layout="center"
      maxWidth={420}
      closeAccessibilityLabel="Fechar exportação">
      <Text className="mb-3.5 text-sm leading-5 text-light-text-secondary dark:text-dark-text-secondary">
        Selecione o intervalo de anos que deseja exportar. Cada ano terá sua própria aba com os 12
        meses em colunas, resumo de cotas e transferências.
      </Text>

      <YearRangeSelector
        startYear={startYear}
        endYear={endYear}
        disabled={exporting}
        onStepStartYear={stepStartYear}
        onStepEndYear={stepEndYear}
      />

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={handleSelectAvailableRange}
        disabled={exporting}>
        <Animated.View
          style={quickStyle}
          className="mb-4 flex-row items-center justify-between rounded-xl border border-light-border-color bg-light-card-background px-3.5 py-2.5 dark:border-dark-border-color dark:bg-dark-card-background">
          <View className="flex-row items-center gap-2">
            <Feather name="calendar" size={14} color={colors.primaryGold} />
            <Text className="text-xs font-semibold text-light-text-primary dark:text-dark-text-primary">
              Período com lançamentos ({minAvailableYear} – {safeMaxYear})
            </Text>
          </View>
          <Text className="text-xs font-bold text-light-primary-gold dark:text-dark-primary-gold">
            {yearCount} {yearCount === 1 ? 'aba' : 'abas'}
          </Text>
        </Animated.View>
      </TouchableOpacity>

      {isRangeTooLarge && (
        <Text className="mb-3 text-xs font-semibold text-light-expense-color dark:text-dark-expense-color">
          Selecione um intervalo de no máximo 15 anos por arquivo.
        </Text>
      )}

      <AppButton
        label="Exportar e Compartilhar"
        loadingLabel="Gerando planilha..."
        loading={exporting}
        icon="share-2"
        onPress={() => onConfirm(startYear, endYear)}
        disabled={exporting || isRangeTooLarge || startYear > endYear}
        size="full"
      />
    </ModalShell>
  );
}
