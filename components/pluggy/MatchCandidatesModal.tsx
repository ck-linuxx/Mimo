import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { MONTH_NAMES } from 'utils/billingCycle';
import { stepMonth } from 'utils/calendar';
import { paginateItems } from 'utils/pagination';
import { ActionButton } from 'components/ActionButton';
import { MonthNavigator } from 'components/MonthNavigator';
import { PaginatedList } from 'components/PaginatedList';
import { MatchCandidateRow } from 'components/pluggy/MatchCandidateRow';
import { StagingSummaryCard } from 'components/pluggy/StagingSummaryCard';
import {
  findMatchCandidates,
  searchManualLinkTargetsByMonth,
} from 'utils/pluggy/matchingPluggy';
import { queryClient } from 'services/queryClient';
import { queryKeysPluggy } from 'constants/queryKeysPluggy';
import type { EnrichedStagingItem, PluggyInboxData } from 'hooks/pluggy/usePluggyInbox';
import type { Transaction } from 'db/schema';

interface MatchCandidatesModalProps {
  visible: boolean;
  item: EnrichedStagingItem | null;
  onSelectTarget: (stagingId: string, target: Transaction) => void;
  onClose: () => void;
}

/** Modal for linking an imported bank transaction to an existing transaction with 1:N support. */
export function MatchCandidatesModal({
  visible,
  item,
  onSelectTarget,
  onClose,
}: MatchCandidatesModalProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const { isTablet, isNotebookMode } = useBreakpoint();

  const initialDate = item ? new Date(item.staging.date) : new Date();
  const [lastOpenKey, setLastOpenKey] = useState<string | null>(null);
  const [year, setYear] = useState(initialDate.getFullYear());
  const [month, setMonth] = useState(initialDate.getMonth());
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5);

  const openKey = visible && item ? item.staging.id : null;
  if (openKey !== lastOpenKey) {
    setLastOpenKey(openKey);
    if (openKey && item) {
      const d = new Date(item.staging.date);
      setYear(d.getFullYear());
      setMonth(d.getMonth());
      setQuery('');
      setPage(0);
    }
  }

  const matchContext = visible
    ? queryClient.getQueryData<PluggyInboxData>(queryKeysPluggy.inbox())?.matchContext
    : undefined;

  const suggested = useMemo(() => {
    if (!item) return [];
    return findMatchCandidates(item.staging, item.bankAccount, matchContext);
  }, [item, matchContext]);

  const monthResults = useMemo(() => {
    if (!item) return [];
    const suggestedIds = new Set(suggested.map((s) => s.transaction.id));
    return searchManualLinkTargetsByMonth(
      item.staging,
      year,
      month,
      query,
      matchContext
    ).filter((c) => query.trim().length > 0 || !suggestedIds.has(c.transaction.id));
  }, [item, year, month, query, suggested, matchContext]);

  const { items: paginatedMonthItems, safePage } = useMemo(
    () => paginateItems(monthResults, page, pageSize),
    [monthResults, page, pageSize]
  );

  const navigateMonth = (direction: 'prev' | 'next') => {
    setPage(0);
    const next = stepMonth(year, month, direction);
    setYear(next.year);
    setMonth(next.month);
  };

  const handleSelectCandidate = (target: Transaction) => {
    if (!item) return;
    onClose();
    onSelectTarget(item.staging.id, target);
  };

  const tabletMaxWidth = isNotebookMode ? 640 : 540;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        className={isTablet ? 'flex-1 items-center justify-center p-6' : 'flex-1 justify-end'}
        style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
        {!isTablet && <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onClose} />}
        <View
          className={
            isTablet
              ? 'max-h-[88%] w-full rounded-3xl border border-light-border-color bg-light-background p-5 dark:border-dark-border-color dark:bg-dark-background'
              : 'max-h-[88%] rounded-t-3xl bg-light-background p-5 dark:bg-dark-background'
          }
          style={isTablet ? { maxWidth: tabletMaxWidth } : undefined}>
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="mr-3 flex-1 text-lg font-bold text-light-text-primary dark:text-dark-text-primary">
              Vincular a transação existente
            </Text>
            <ActionButton icon="x" onPress={onClose} iconSize={18} />
          </View>

          {item && <StagingSummaryCard item={item} />}

          <MonthNavigator year={year} month={month} onNavigate={navigateMonth} />

          <View className="mb-3 flex-row items-center gap-2 rounded-xl border border-light-border-color bg-light-card-background px-3 py-2 dark:border-dark-border-color dark:bg-dark-card-background">
            <Feather name="search" size={15} color={colors.textSecondary} />
            <TextInput
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                setPage(0);
              }}
              placeholder="Buscar transação por descrição ou valor..."
              placeholderTextColor={colors.textSecondary}
              className="flex-1 py-0.5 text-sm text-light-text-primary dark:text-dark-text-primary"
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setQuery('');
                  setPage(0);
                }}>
                <Feather name="x" size={15} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {suggested.length > 0 && query.trim().length === 0 && (
              <View className="mb-3">
                <Text className="mb-2 text-xs font-bold uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                  Sugestões compatíveis
                </Text>
                {suggested.map((c) => (
                  <MatchCandidateRow
                    key={c.transaction.id}
                    candidate={c}
                    highlight
                    onSelect={handleSelectCandidate}
                  />
                ))}
              </View>
            )}

            <PaginatedList
              data={paginatedMonthItems}
              totalCount={monthResults.length}
              page={safePage}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[5, 10, 20]}
              estimatedItemHeight={68}
              emptyIcon="calendar"
              emptyText={`Nenhuma transação em ${MONTH_NAMES[month]} de ${year}`}
              emptySubtext="Use as setas acima para navegar para outro mês ou ajuste a busca."
              renderItem={(c) => (
                <MatchCandidateRow
                  key={c.transaction.id}
                  candidate={c}
                  onSelect={handleSelectCandidate}
                />
              )}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
