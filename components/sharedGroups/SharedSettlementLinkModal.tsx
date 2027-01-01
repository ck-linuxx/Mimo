import React, { useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput as RNTextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { useRecurringLinkCandidatesPaginated } from 'hooks/sharedGroups/useRecurringLinkCandidatesPaginated';
import { ModalShell } from 'components/form/ModalShell';
import { MonthNavigator } from 'components/MonthNavigator';
import { PaginatedList } from 'components/PaginatedList';
import { CurrentLinkBanner } from 'components/sharedGroups/CurrentLinkBanner';
import { RecurringCandidateItem } from 'components/sharedGroups/RecurringCandidateItem';
import { MONTH_NAMES } from 'utils/billingCycle';
import { stepMonth } from 'utils/calendar';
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

  return (
    <ModalShell
      visible={visible}
      onClose={onClose}
      title="Vincular transação recorrente"
      subtitle={`Grupo: ${groupName}`}
      layout="responsive"
      maxHeight="88%"
      closeAccessibilityLabel="Fechar vínculo de recorrência">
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
        <CurrentLinkBanner
          currentLinkedDescription={currentLinkedDescription}
          onUnlink={handleRequestUnlink}
        />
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
          renderItem={(tx) => (
            <RecurringCandidateItem
              key={tx.id}
              transaction={tx}
              isCurrentLinked={
                currentLinkedTxId === tx.id ||
                tx.consolidatedSharedGroupId === groupId
              }
              onSelect={() => handleChooseTransaction(tx)}
            />
          )}
        />
      </ScrollView>
    </ModalShell>
  );
}
