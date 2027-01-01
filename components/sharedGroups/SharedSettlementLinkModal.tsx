import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput as RNTextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { SPRING_MODAL } from 'constants/animations';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { useRecurringLinkCandidatesPaginated } from 'hooks/sharedGroups/useRecurringLinkCandidatesPaginated';
import { ActionButton } from 'components/ActionButton';
import { MonthNavigator } from 'components/MonthNavigator';
import { PaginatedList } from 'components/PaginatedList';
import { MONTH_NAMES } from 'utils/billingCycle';
import { stepMonth } from 'utils/calendar';
import { formatCurrency } from 'utils/formatCurrency';
import { TransactionStatusEnum } from 'types';
import type { TransactionWithCategory } from 'types';

interface SharedSettlementLinkModalProps {
  visible: boolean;
  groupId: string;
  groupName: string;
  initialYear: number;
  initialMonth: number;
  currentLinkedTxId?: string | null;
  hasManualLink?: boolean;
  currentLinkedDescription?: string | null;
  onSelectTarget: (target: TransactionWithCategory) => void;
  onUnlinkManual?: () => void;
  onClose: () => void;
}

/**
 * Modal for linking a shared group's consolidated amount to an existing user-created main-list
 * recurring transaction (`GroupTypeEnum.Recurring`), or restoring automatic management.
 */
export function SharedSettlementLinkModal({
  visible,
  groupId,
  groupName,
  initialYear,
  initialMonth,
  currentLinkedTxId,
  hasManualLink = false,
  currentLinkedDescription,
  onSelectTarget,
  onUnlinkManual,
  onClose,
}: SharedSettlementLinkModalProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const { isTablet, isNotebookMode } = useBreakpoint();

  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5);

  const syncKey = `${visible}::${initialYear}::${initialMonth}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (visible) {
      setYear(initialYear);
      setMonth(initialMonth);
      setQuery('');
      setPage(0);
    }
  }

  const scaleAnim = useSharedValue(0.95);

  useEffect(() => {
    if (visible) {
      scaleAnim.set(0.95);
      scaleAnim.set(withSpring(1, SPRING_MODAL));
    }
  }, [visible, scaleAnim]);

  const modalCardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleAnim.value }],
  }));

  const { data, totalCount } = useRecurringLinkCandidatesPaginated(
    groupId,
    year,
    month,
    query,
    page,
    pageSize,
    visible
  );

  const navigateMonth = (direction: 'prev' | 'next') => {
    setPage(0);
    const next = stepMonth(year, month, direction);
    setYear(next.year);
    setMonth(next.month);
  };

  const handleChooseTransaction = (tx: TransactionWithCategory) => {
    onClose();
    setTimeout(() => {
      onSelectTarget(tx);
    }, 220);
  };

  const handleRequestUnlink = () => {
    if (!onUnlinkManual) return;
    onClose();
    setTimeout(() => {
      onUnlinkManual();
    }, 220);
  };

  if (!visible) return null;

  const tabletMaxWidth = isNotebookMode ? 640 : 540;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isTablet ? 'fade' : 'slide'}
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className={
          isTablet
            ? 'flex-1 items-center justify-center bg-black/60 p-6'
            : 'flex-1 justify-end bg-black/60'
        }>
        <Pressable className="absolute inset-0" onPress={onClose} />

        <Animated.View
          className={
            isTablet
              ? 'w-full rounded-3xl border border-light-border-color bg-light-background p-5 dark:border-dark-border-color dark:bg-dark-background'
              : 'w-full rounded-t-3xl bg-light-background p-5 dark:bg-dark-background'
          }
          style={[
            {
              maxWidth: isTablet ? tabletMaxWidth : undefined,
              maxHeight: '88%',
            },
            isTablet ? modalCardAnimStyle : undefined,
          ]}>
          <View className="mb-3 flex-row items-center justify-between">
            <View className="mr-3 flex-1">
              <Text className="text-lg font-bold text-light-text-primary dark:text-dark-text-primary">
                Vincular transação recorrente
              </Text>
              <Text
                className="mt-0.5 text-xs text-light-text-secondary dark:text-dark-text-secondary"
                numberOfLines={1}>
                Grupo: {groupName}
              </Text>
            </View>
            <ActionButton
              icon="x"
              onPress={onClose}
              iconSize={18}
              accessibilityLabel="Fechar vínculo de recorrência"
            />
          </View>

          <View className="mb-3 flex-row items-start gap-2.5 rounded-2xl border border-light-border-color bg-light-primary-gold/15 p-3 dark:border-dark-border-color dark:bg-dark-primary-gold/15">
            <Feather
              name="repeat"
              size={15}
              color={colors.primaryGold}
              style={{ marginTop: 1 }}
            />
            <Text className="flex-1 text-xs leading-[18px] text-light-text-primary dark:text-dark-text-primary">
              Selecione uma transação recorrente da listagem principal. Esta ocorrência e as futuras
              receberão automaticamente o valor da sua cota.
            </Text>
          </View>

          {hasManualLink && onUnlinkManual && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleRequestUnlink}
              className="mb-3 flex-row items-center justify-between rounded-xl border border-light-expense-color/40 bg-light-expense-color/10 px-3.5 py-2.5 dark:border-dark-expense-color/40 dark:bg-dark-expense-color/10">
              <View className="mr-2 flex-1 flex-row items-center gap-2">
                <Feather name="unlock" size={14} color={colors.expenseColor} />
                <View className="flex-1">
                  <Text className="text-xs font-bold text-light-expense-color dark:text-dark-expense-color">
                    Desvincular recorrência atual
                  </Text>
                  {currentLinkedDescription ? (
                    <Text
                      className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary"
                      numberOfLines={1}>
                      Vinculado a: {currentLinkedDescription} (voltar para automático)
                    </Text>
                  ) : null}
                </View>
              </View>
              <Feather name="chevron-right" size={15} color={colors.expenseColor} />
            </TouchableOpacity>
          )}

          <MonthNavigator year={year} month={month} onNavigate={navigateMonth} />

          <View className="mb-3 flex-row items-center gap-2 rounded-xl border border-light-border-color bg-light-card-background px-3.5 py-2.5 dark:border-dark-border-color dark:bg-dark-card-background">
            <Feather name="search" size={16} color={colors.textSecondary} />
            <RNTextInput
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                setPage(0);
              }}
              placeholder="Buscar transação recorrente por nome..."
              placeholderTextColor={colors.textSecondary}
              style={{
                flex: 1,
                fontSize: 14,
                color: colors.textPrimary,
                paddingVertical: 0,
              }}
            />
            {query.length > 0 && (
              <TouchableOpacity
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => {
                  setQuery('');
                  setPage(0);
                }}>
                <Feather name="x" size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView
            style={{ flexGrow: 0 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            <PaginatedList
              data={data}
              totalCount={totalCount}
              page={page}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[5, 10, 20]}
              estimatedItemHeight={72}
              emptyIcon="repeat"
              emptyText={`Nenhuma recorrência manual em ${MONTH_NAMES[month]} de ${year}`}
              emptySubtext="Crie uma transação recorrente na listagem principal para vinculá-la, ou mantenha o lançamento automático do grupo."
              renderItem={(tx) => {
                const isCurrentLinked =
                  currentLinkedTxId === tx.id ||
                  tx.consolidatedSharedGroupId === groupId;
                const catColor = tx.category?.color ?? colors.primaryGold;
                const catIcon = (tx.category?.icon ??
                  'repeat') as React.ComponentProps<typeof Feather>['name'];
                const isPaid = tx.status === TransactionStatusEnum.Paid;
                const dateStr = new Date(tx.date).toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                });

                return (
                  <TouchableOpacity
                    key={tx.id}
                    activeOpacity={isCurrentLinked ? 1 : 0.75}
                    disabled={isCurrentLinked}
                    onPress={() => handleChooseTransaction(tx)}
                    className="flex-row items-center justify-between bg-light-card-background px-4 py-3.5 dark:bg-dark-card-background"
                    style={isCurrentLinked ? { opacity: 0.75 } : undefined}>
                    <View className="mr-2.5 flex-1 flex-row items-center gap-3">
                      <View
                        className="h-11 w-11 items-center justify-center rounded-xl"
                        style={{ backgroundColor: catColor + '20' }}>
                        <Feather name={catIcon} size={18} color={catColor} />
                      </View>
                      <View className="flex-1">
                        <View className="flex-row items-center gap-1.5">
                          <Text
                            className="flex-shrink text-sm font-semibold text-light-text-primary dark:text-dark-text-primary"
                            numberOfLines={1}>
                            {tx.description}
                          </Text>
                          {isCurrentLinked && (
                            <View className="rounded-md bg-light-primary-gold/20 px-1.5 py-0.5 dark:bg-dark-primary-gold/20">
                              <Text className="text-[10px] font-bold text-light-primary-gold dark:text-dark-primary-gold">
                                Vinculada
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text className="mt-0.5 text-xs text-light-text-secondary dark:text-dark-text-secondary">
                          {tx.category?.name ?? 'Recorrente'} · {dateStr}
                        </Text>
                      </View>
                    </View>

                    <View className="items-end gap-1">
                      <Text className="text-sm font-bold text-light-expense-color dark:text-dark-expense-color">
                        {formatCurrency(tx.amount)}
                      </Text>
                      <View
                        className={
                          isPaid
                            ? 'rounded-full bg-light-income-color px-2 py-0.5 dark:bg-dark-income-color'
                            : 'rounded-full bg-light-expense-color px-2 py-0.5 dark:bg-dark-expense-color'
                        }>
                        <Text className="text-[10px] font-semibold text-white">
                          {isPaid ? 'Pago' : 'Pendente'}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
