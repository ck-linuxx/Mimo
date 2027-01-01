import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { SPRING_BOUNCE, SPRING_MODAL } from 'constants/animations';
import { ActionButton } from 'components/ActionButton';
import { AppButton } from 'components/AppButton';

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

  const scaleAnim = useSharedValue(0.94);
  const quickScale = useSharedValue(1);

  useEffect(() => {
    if (visible) {
      scaleAnim.set(0.94);
      scaleAnim.set(withSpring(1, SPRING_MODAL));
    }
  }, [visible, scaleAnim]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleAnim.value }],
  }));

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

  if (!visible) return null;

  const yearCount = Math.max(1, endYear - startYear + 1);
  const isRangeTooLarge = yearCount > 15;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!exporting) onClose();
      }}>
      <View className="flex-1 items-center justify-center bg-black/60 px-5">
        <Pressable
          className="absolute inset-0"
          onPress={() => {
            if (!exporting) onClose();
          }}
        />

        <Animated.View
          style={[{ maxWidth: 420 }, cardStyle]}
          className="w-full rounded-3xl border border-light-border-color bg-light-card-background p-5 dark:border-dark-border-color dark:bg-dark-card-background">
          <View className="mb-3.5 flex-row items-center justify-between">
            <View className="mr-3 flex-1">
              <Text className="text-lg font-bold text-light-text-primary dark:text-dark-text-primary">
                Exportar para Excel
              </Text>
              <Text
                className="mt-0.5 text-xs text-light-text-secondary dark:text-dark-text-secondary"
                numberOfLines={1}>
                {groupName}
              </Text>
            </View>
            <ActionButton
              icon="x"
              iconSize={18}
              onPress={onClose}
              disabled={exporting}
              accessibilityLabel="Fechar exportação"
            />
          </View>

          <Text className="mb-3.5 text-sm leading-5 text-light-text-secondary dark:text-dark-text-secondary">
            Selecione o intervalo de anos que deseja exportar. Cada ano terá sua própria aba com os
            12 meses em colunas, resumo de cotas e transferências.
          </Text>

          <View className="mb-3.5 gap-3">
            <View className="rounded-2xl border border-light-border-color bg-light-icon-background p-3.5 dark:border-dark-border-color dark:bg-dark-icon-background">
              <Text className="mb-2 text-[11px] font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                De (Ano Inicial)
              </Text>
              <View className="flex-row items-center justify-between">
                <ActionButton
                  icon="chevron-left"
                  iconSize={18}
                  onPress={() => stepStartYear(-1)}
                  disabled={exporting || startYear <= 2000}
                />
                <Text className="text-[22px] font-bold text-light-text-primary dark:text-dark-text-primary">
                  {startYear}
                </Text>
                <ActionButton
                  icon="chevron-right"
                  iconSize={18}
                  onPress={() => stepStartYear(1)}
                  disabled={exporting || startYear >= 2100}
                />
              </View>
            </View>

            <View className="rounded-2xl border border-light-border-color bg-light-icon-background p-3.5 dark:border-dark-border-color dark:bg-dark-icon-background">
              <Text className="mb-2 text-[11px] font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                Até (Ano Final)
              </Text>
              <View className="flex-row items-center justify-between">
                <ActionButton
                  icon="chevron-left"
                  iconSize={18}
                  onPress={() => stepEndYear(-1)}
                  disabled={exporting || endYear <= 2000}
                />
                <Text className="text-[22px] font-bold text-light-text-primary dark:text-dark-text-primary">
                  {endYear}
                </Text>
                <ActionButton
                  icon="chevron-right"
                  iconSize={18}
                  onPress={() => stepEndYear(1)}
                  disabled={exporting || endYear >= 2100}
                />
              </View>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSelectAvailableRange}
            disabled={exporting}>
            <Animated.View
              style={quickStyle}
              className="mb-4 flex-row items-center justify-between rounded-xl border border-light-border-color bg-light-background px-3.5 py-2.5 dark:border-dark-border-color dark:bg-dark-background">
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
        </Animated.View>
      </View>
    </Modal>
  );
}
