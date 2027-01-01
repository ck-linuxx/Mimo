import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { ScreenHeader } from 'components/ScreenHeader';
import { AppButton } from 'components/AppButton';
import { CustomAlert } from 'components/CustomAlert';
import { MonthNavigator } from 'components/MonthNavigator';
import { PaginatedList } from 'components/PaginatedList';
import { TransactionItem } from 'components/TransactionItem';
import { DetailHeaderActions } from 'components/sharedGroups/detail/DetailHeaderActions';
import { DetailModals } from 'components/sharedGroups/detail/DetailModals';
import { MemberBalancesCard } from 'components/sharedGroups/detail/MemberBalancesCard';
import { MonthlySummaryCard } from 'components/sharedGroups/detail/MonthlySummaryCard';
import { SettlementTransfersCard } from 'components/sharedGroups/detail/SettlementTransfersCard';
import { SharedGroupDetailState } from 'components/sharedGroups/detail/SharedGroupDetailState';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { useCustomAlert } from 'hooks/useCustomAlert';
import { useSettings } from 'hooks/useSettings';
import { useSharedGroupDetail } from 'hooks/sharedGroups/useSharedGroupDetail';
import { useSharedGroupDetailActions } from 'hooks/sharedGroups/useSharedGroupDetailActions';
import { useSharedGroupTransactionsPaginated } from 'hooks/sharedGroups/useSharedGroupTransactionsPaginated';
import { useExportSharedGroupExcel } from 'hooks/sharedGroups/useExportSharedGroupExcel';
import {
  isAutoConsolidatedTransaction,
  syncConsolidatedTransactionsForGroup,
} from 'services/sharedGroups/sharedGroupService';
import { stepMonth } from 'utils/calendar';

/**
 * Main shared group detail screen displaying monthly totals, per-person colored balance cards,
 * settlement transfers ("Para quem enviar"), consolidated main-list recurring transaction link,
 * DB-paginated shared transactions, and annual Excel export with native OS sharing.
 */
export default function SharedGroupDetailScreen() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { formMaxWidth } = useBreakpoint();
  const { askForReceipt } = useSettings();

  const { alertConfig, visible: alertVisible, hideAlert, showConfirm, showError, showSuccess } =
    useCustomAlert();

  const [period, setPeriod] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const { year, month } = period;

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5);

  const [showManageMembersModal, setShowManageMembersModal] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showConsolidatedDetails, setShowConsolidatedDetails] = useState(false);

  const { data: detailData, loading: loadingDetail, refetch: refetchDetail } =
    useSharedGroupDetail(id, year, month);
  const {
    data: paginatedTransactions,
    totalCount: totalTransactions,
    refetch: refetchTransactions,
  } = useSharedGroupTransactionsPaginated(id, year, month, page, pageSize);
  const { exportExcel, loading: exportingExcel } = useExportSharedGroupExcel();

  const refetchAll = useCallback(() => {
    refetchDetail();
    refetchTransactions();
  }, [refetchDetail, refetchTransactions]);

  useFocusEffect(
    useCallback(() => {
      if (id) syncConsolidatedTransactionsForGroup(id);
      refetchAll();
    }, [id, refetchAll])
  );

  const handleNavigateMonth = useCallback((direction: 'prev' | 'next') => {
    setPage(0);
    setPeriod((prev) => stepMonth(prev.year, prev.month, direction));
  }, []);

  const group = detailData.group;
  const summary = detailData.monthlySummary;
  const consolidatedTx = detailData.consolidatedTransaction;

  const actions = useSharedGroupDetailActions({
    groupId: id,
    group,
    consolidatedTransaction: consolidatedTx,
    year,
    month,
    refetchAll,
    exportExcel,
    closeManageMembersModal: () => setShowManageMembersModal(false),
    closeExportModal: () => setShowExportModal(false),
    showConfirm,
    showSuccess,
    showError,
  });

  const effectivePercentagesMap = useMemo(() => {
    if (!summary) return undefined;
    const map: Record<string, number> = {};
    for (const ms of summary.memberSummaries) {
      if (ms.isActiveInMonth) map[ms.member.id] = ms.effectivePercentage;
    }
    return map;
  }, [summary]);

  if (loadingDetail && !group) {
    return <SharedGroupDetailState variant="loading" maxWidth={formMaxWidth ?? 720} onBack={() => router.back()} />;
  }

  if (!group || !summary) {
    return <SharedGroupDetailState variant="not-found" maxWidth={formMaxWidth ?? 720} onBack={() => router.back()} />;
  }

  const visibleMemberSummaries = summary.memberSummaries.filter(
    (ms) => ms.isActiveInMonth || ms.paidAmount > 0 || ms.quotaAmount > 0
  );
  const hasManualLink = Boolean(consolidatedTx && !isAutoConsolidatedTransaction(consolidatedTx));

  return (
    <ScreenWrapper style={{ backgroundColor: colors.background }} maxWidth={formMaxWidth ?? 720}>
      <ScreenHeader
        title={group.name}
        onBack={() => router.back()}
        rightActionCount={2}
        rightActions={
          <DetailHeaderActions
            onExport={() => setShowExportModal(true)}
            onEdit={() => router.push(`/(stack)/sharedGroupEdit?id=${group.id}`)}
          />
        }
      />

      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 4, paddingBottom: 40, gap: 16 }}>
        <MonthNavigator
          year={year}
          month={month}
          onNavigate={handleNavigateMonth}
          className="flex-row items-center justify-between rounded-2xl border border-light-border-color bg-light-card-background px-2.5 py-2 dark:border-dark-border-color dark:bg-dark-card-background"
        />

        <MonthlySummaryCard
          totalAmount={summary.totalAmount}
          ownerQuotaAmount={summary.ownerQuotaAmount}
          consolidatedTx={consolidatedTx}
          onOpenConsolidatedDetails={() => setShowConsolidatedDetails(true)}
          onOpenLinkModal={() => setShowLinkModal(true)}
        />

        <MemberBalancesCard
          memberSummaries={visibleMemberSummaries}
          onManagePercentages={() => setShowManageMembersModal(true)}
        />

        <SettlementTransfersCard transfers={summary.transfers} />

        <View className="flex-row items-center justify-between pt-1">
          <Text className="text-base font-bold text-light-text-primary dark:text-dark-text-primary">
            Contas do Grupo ({totalTransactions})
          </Text>
          <AppButton
            label="Adicionar Conta"
            compact
            onPress={() => router.push(`/(stack)/sharedGroupAddTransaction?sharedGroupId=${group.id}`)}
          />
        </View>

        <PaginatedList
          data={paginatedTransactions}
          totalCount={totalTransactions}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[5, 10, 20]}
          estimatedItemHeight={84}
          emptyIcon="file-text"
          emptyText="Nenhuma conta lançada neste mês"
          emptySubtext="Toque em Adicionar Conta ou mova uma transação existente para este grupo."
          renderItem={(tx) => (
            <TransactionItem key={tx.id} transaction={tx} variant="flat" askForReceipt={askForReceipt} onStatusChanged={refetchAll} />
          )}
        />
      </ScrollView>

      <DetailModals
        group={group}
        members={detailData.members}
        effectivePercentages={effectivePercentagesMap}
        consolidatedTx={consolidatedTx}
        hasManualLink={hasManualLink}
        year={year}
        month={month}
        minYear={detailData.minYear}
        maxYear={detailData.maxYear}
        exportingExcel={exportingExcel}
        showManageMembersModal={showManageMembersModal}
        showLinkModal={showLinkModal}
        showExportModal={showExportModal}
        showConsolidatedDetails={showConsolidatedDetails}
        onCloseManageMembers={() => setShowManageMembersModal(false)}
        onCloseLinkModal={() => setShowLinkModal(false)}
        onCloseExportModal={() => setShowExportModal(false)}
        onCloseConsolidatedDetails={() => setShowConsolidatedDetails(false)}
        onSavePercentages={actions.handleSavePercentages}
        onAddMember={actions.handleAddMember}
        onUpdateMemberDetails={actions.handleUpdateMemberDetails}
        onArchiveMember={actions.handleArchiveMember}
        onSelectRecurringTarget={actions.handleSelectRecurringTarget}
        onUnlinkManualRecurring={actions.handleUnlinkManualRecurring}
        onConfirmExportExcel={actions.handleConfirmExportExcel}
      />

      {alertConfig && (
        <CustomAlert
          visible={alertVisible}
          type={alertConfig.type}
          title={alertConfig.title}
          message={alertConfig.message}
          buttons={alertConfig.buttons}
          onClose={hideAlert}
          autoClose={alertConfig.autoClose}
        />
      )}
    </ScreenWrapper>
  );
}
