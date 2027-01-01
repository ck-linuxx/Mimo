import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { SPRING_BOUNCE } from 'constants/animations';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { ScreenHeader } from 'components/ScreenHeader';
import { ActionButton } from 'components/ActionButton';
import { AppButton } from 'components/AppButton';
import { CustomAlert } from 'components/CustomAlert';
import { InfoCard } from 'components/InfoCard';
import { Loading } from 'components/Loading';
import { MonthNavigator } from 'components/MonthNavigator';
import { PaginatedList } from 'components/PaginatedList';
import { StatCard } from 'components/StatCard';
import { TransactionItem } from 'components/TransactionItem';
import { TransactionDetailsModal } from 'components/TransactionDetailsModal';
import { ExportSharedExcelModal } from 'components/sharedGroups/ExportSharedExcelModal';
import { ManageMemberPercentagesModal } from 'components/sharedGroups/ManageMemberPercentagesModal';
import { SharedSettlementLinkModal } from 'components/sharedGroups/SharedSettlementLinkModal';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { useCustomAlert } from 'hooks/useCustomAlert';
import { useSettings } from 'hooks/useSettings';
import { useSharedGroupDetail } from 'hooks/sharedGroups/useSharedGroupDetail';
import { useSharedGroupTransactionsPaginated } from 'hooks/sharedGroups/useSharedGroupTransactionsPaginated';
import { useExportSharedGroupExcel } from 'hooks/sharedGroups/useExportSharedGroupExcel';
import {
  addSharedGroupMember,
  archiveSharedGroupMember,
  isAutoConsolidatedTransaction,
  linkExistingRecurringTransactionToSharedGroup,
  syncConsolidatedTransactionsForGroup,
  unlinkRecurringTransactionFromSharedGroup,
  updateSharedGroupMemberDetails,
  updateSharedGroupPercentages,
} from 'services/sharedGroups/sharedGroupService';
import { stepMonth } from 'utils/calendar';
import { formatCurrency } from 'utils/formatCurrency';
import { getMemberDisplayName } from 'utils/sharedGroups/sharedCalculations';
import {
  TransactionStatusEnum,
  type SharedGroupMember,
  type TransactionWithCategory,
} from 'types';

interface AnimatedPillActionProps {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  onPress: () => void;
  variant: 'goldTint' | 'iconBg';
  primaryGold: string;
}

function AnimatedPillAction({
  icon,
  label,
  onPress,
  variant,
  primaryGold,
}: AnimatedPillActionProps) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(() => {
    scale.set(withSpring(0.94, SPRING_BOUNCE));
  }, [scale]);

  const handlePressOut = useCallback(() => {
    scale.set(withSpring(1, SPRING_BOUNCE));
  }, [scale]);

  return (
    <Animated.View style={animStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel={label}
        className={
          variant === 'goldTint'
            ? 'flex-row items-center gap-1.5 rounded-xl bg-light-primary-gold/20 px-3.5 py-2.5 dark:bg-dark-primary-gold/20'
            : 'flex-row items-center gap-1.5 rounded-xl bg-light-icon-background px-3.5 py-2.5 dark:bg-dark-icon-background'
        }>
        <Feather name={icon} size={14} color={primaryGold} />
        <Text className="text-xs font-bold text-light-primary-gold dark:text-dark-primary-gold">
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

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

  const {
    alertConfig,
    visible: alertVisible,
    hideAlert,
    showConfirm,
    showError,
    showSuccess,
  } = useCustomAlert();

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

  const {
    data: detailData,
    loading: loadingDetail,
    refetch: refetchDetail,
  } = useSharedGroupDetail(id, year, month);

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
      if (id) {
        syncConsolidatedTransactionsForGroup(id);
      }
      refetchAll();
    }, [id, refetchAll])
  );

  const handleNavigateMonth = useCallback((direction: 'prev' | 'next') => {
    setPage(0);
    setPeriod((prev) => stepMonth(prev.year, prev.month, direction));
  }, []);

  const handleSelectRecurringTarget = useCallback(
    (target: TransactionWithCategory) => {
      if (!id || !detailData.group) return;
      const dateStr = new Date(target.date).toLocaleDateString('pt-BR');
      showConfirm(
        'Vincular transação recorrente?',
        `Deseja vincular o rateio de "${detailData.group.name}" à transação recorrente "${target.description}" (${dateStr} · ${formatCurrency(target.amount)})?\n\nEsta transação e todas as ocorrências futuras dessa recorrência passarão a mostrar automaticamente sua parte atualizada neste grupo.`,
        () => {
          try {
            linkExistingRecurringTransactionToSharedGroup({
              groupId: id,
              targetTransactionId: target.id,
            });
            refetchAll();
            showSuccess(
              'Recorrência vinculada!',
              'Esta ocorrência e as futuras foram sincronizadas com o grupo.'
            );
          } catch (e) {
            showError('Erro ao vincular', e instanceof Error ? e.message : 'Erro inesperado');
          }
        }
      );
    },
    [id, detailData.group, refetchAll, showConfirm, showError, showSuccess]
  );

  const handleUnlinkManualRecurring = useCallback(() => {
    if (!id || !detailData.group || !detailData.consolidatedTransaction) return;
    const tx = detailData.consolidatedTransaction;
    const dateStr = new Date(tx.date).toLocaleDateString('pt-BR');
    showConfirm(
      'Desvincular recorrência manual?',
      `Deseja desvincular "${tx.description}" (${dateStr} · ${formatCurrency(tx.amount)}) do grupo "${detailData.group.name}" a partir deste mês e voltar ao lançamento automático?`,
      () => {
        try {
          unlinkRecurringTransactionFromSharedGroup({
            groupId: id,
            year,
            month,
          });
          refetchAll();
          showSuccess(
            'Vínculo restaurado!',
            'O grupo voltou a gerenciar automaticamente o lançamento consolidado.'
          );
        } catch (e) {
          showError('Erro ao desvincular', e instanceof Error ? e.message : 'Erro inesperado');
        }
      }
    );
  }, [
    id,
    year,
    month,
    detailData.group,
    detailData.consolidatedTransaction,
    refetchAll,
    showConfirm,
    showError,
    showSuccess,
  ]);

  const handleSavePercentages = useCallback(
    (percentages: Record<string, number>) => {
      if (!id) return;
      try {
        updateSharedGroupPercentages({
          groupId: id,
          percentages,
          year,
          month,
        });
        setShowManageMembersModal(false);
        refetchAll();
        showSuccess('Porcentagens atualizadas!');
      } catch (e) {
        showError('Erro ao salvar', e instanceof Error ? e.message : 'Erro inesperado');
      }
    },
    [id, year, month, refetchAll, showError, showSuccess]
  );

  const handleAddMember = useCallback(
    (memberName: string, memberColor: string) => {
      if (!id) return;
      try {
        addSharedGroupMember({
          groupId: id,
          name: memberName,
          color: memberColor,
          year,
          month,
        });
        refetchAll();
        showSuccess('Participante adicionado', 'As porcentagens ativas foram reajustadas.');
      } catch (e) {
        showError('Erro ao adicionar', e instanceof Error ? e.message : 'Erro inesperado');
      }
    },
    [id, year, month, refetchAll, showError, showSuccess]
  );

  const handleUpdateMemberDetails = useCallback(
    (params: { memberId: string; name?: string; alias?: string | null; color?: string }) => {
      try {
        updateSharedGroupMemberDetails(params);
        refetchAll();
      } catch (e) {
        showError('Erro ao atualizar', e instanceof Error ? e.message : 'Erro inesperado');
      }
    },
    [refetchAll, showError]
  );

  const handleArchiveMember = useCallback(
    (member: SharedGroupMember) => {
      showConfirm(
        'Arquivar participante?',
        `Deseja arquivar "${member.name}" a partir de hoje?\n\nTodas as transações até hoje continuarão aparecendo normalmente no histórico retroativo. Transações após esta data serão ignoradas e as porcentagens futuras serão reajustadas entre os participantes ativos.`,
        () => {
          try {
            archiveSharedGroupMember(member.id);
            refetchAll();
            showSuccess('Participante arquivado', 'O histórico retroativo foi preservado.');
          } catch (e) {
            showError('Erro ao arquivar', e instanceof Error ? e.message : 'Erro inesperado');
          }
        }
      );
    },
    [refetchAll, showConfirm, showError, showSuccess]
  );

  const handleConfirmExportExcel = useCallback(
    (startYear: number, endYear: number) => {
      if (!id || !detailData.group) return;

      exportExcel(
        {
          groupId: id,
          startYear,
          endYear,
          onBeforeShare: () =>
            new Promise<void>((resolve) => {
              setShowExportModal(false);
              setTimeout(resolve, 220);
            }),
        },
        () => {
          setShowExportModal(false);
        },
        (errMsg) => {
          setShowExportModal(false);
          setTimeout(() => {
            showError('Erro ao exportar Excel', errMsg);
          }, 220);
        }
      );
    },
    [id, detailData.group, exportExcel, showError]
  );

  const group = detailData.group;
  const summary = detailData.monthlySummary;
  const consolidatedTx = detailData.consolidatedTransaction;

  const effectivePercentagesMap = useMemo(() => {
    if (!summary) return undefined;
    const map: Record<string, number> = {};
    for (const ms of summary.memberSummaries) {
      if (ms.isActiveInMonth) {
        map[ms.member.id] = ms.effectivePercentage;
      }
    }
    return map;
  }, [summary]);

  if (loadingDetail && !group) {
    return (
      <ScreenWrapper
        style={{ backgroundColor: colors.background }}
        maxWidth={formMaxWidth ?? 720}>
        <ScreenHeader title="Grupo Compartilhado" onBack={() => router.back()} />
        <View className="flex-1 items-center justify-center">
          <Loading message="Carregando grupo..." size="medium" />
        </View>
      </ScreenWrapper>
    );
  }

  if (!group || !summary) {
    return (
      <ScreenWrapper
        style={{ backgroundColor: colors.background }}
        maxWidth={formMaxWidth ?? 720}>
        <ScreenHeader title="Grupo não encontrado" onBack={() => router.back()} />
        <View className="flex-1 items-center justify-center px-6">
          <Feather name="alert-circle" size={40} color={colors.expenseColor} />
          <Text className="mt-3 text-center text-base text-light-text-secondary dark:text-dark-text-secondary">
            Não foi possível localizar este grupo compartilhado.
          </Text>
        </View>
      </ScreenWrapper>
    );
  }

  const visibleMemberSummaries = summary.memberSummaries.filter(
    (ms) => ms.isActiveInMonth || ms.paidAmount > 0 || ms.quotaAmount > 0
  );
  const hasManualLink = Boolean(
    consolidatedTx && !isAutoConsolidatedTransaction(consolidatedTx)
  );

  return (
    <ScreenWrapper
      style={{ backgroundColor: colors.background }}
      maxWidth={formMaxWidth ?? 720}>
      <ScreenHeader
        title={group.name}
        onBack={() => router.back()}
        rightActionCount={2}
        rightActions={
          <>
            <ActionButton
              icon="share-2"
              accessibilityLabel="Compartilhar planilha Excel"
              onPress={() => setShowExportModal(true)}
            />
            <ActionButton
              icon="edit-2"
              accessibilityLabel="Editar grupo"
              onPress={() => router.push(`/(stack)/sharedGroupEdit?id=${group.id}`)}
            />
          </>
        }
      />

      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 4,
          paddingBottom: 40,
          gap: 16,
        }}>
        <MonthNavigator
          year={year}
          month={month}
          onNavigate={handleNavigateMonth}
          className="flex-row items-center justify-between rounded-2xl border border-light-border-color bg-light-card-background px-2.5 py-2 dark:border-dark-border-color dark:bg-dark-card-background"
        />

        <InfoCard className="border border-light-border-color dark:border-dark-border-color">
          <Text className="mb-3 text-base font-bold text-light-text-primary dark:text-dark-text-primary">
            Resumo do Mês
          </Text>

          <View className="flex-row gap-3">
            <StatCard
              label="Total do Grupo"
              value={formatCurrency(summary.totalAmount)}
            />
            <StatCard
              label="Sua Parte (Cota)"
              value={formatCurrency(summary.ownerQuotaAmount)}
              valueColor={colors.primaryGold}
            />
          </View>

          <View className="mt-4 border-t border-light-border-color pt-3.5 dark:border-dark-border-color">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-1">
                <Text className="text-xs font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                  Transação na Listagem Principal
                </Text>
                {consolidatedTx ? (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setShowConsolidatedDetails(true)}
                    className="mt-1.5 flex-row flex-wrap items-center gap-2">
                    <Feather name="repeat" size={14} color={colors.primaryGold} />
                    <Text
                      className="flex-shrink text-sm font-semibold text-light-text-primary dark:text-dark-text-primary"
                      numberOfLines={1}>
                      {consolidatedTx.description} · {formatCurrency(consolidatedTx.amount)}
                    </Text>
                    <View
                      className={
                        consolidatedTx.status === TransactionStatusEnum.Paid
                          ? 'rounded-full bg-light-income-color px-2 py-0.5 dark:bg-dark-income-color'
                          : 'rounded-full bg-light-expense-color px-2 py-0.5 dark:bg-dark-expense-color'
                      }>
                      <Text className="text-[10px] font-bold text-white">
                        {consolidatedTx.status === TransactionStatusEnum.Paid
                          ? 'Pago'
                          : 'Pendente'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ) : (
                  <Text className="mt-1 text-xs text-light-text-secondary dark:text-dark-text-secondary">
                    Criada automaticamente ao lançar contas ou vincule uma recorrência.
                  </Text>
                )}
              </View>

              <AnimatedPillAction
                icon="link"
                label={consolidatedTx ? 'Trocar vínculo' : 'Vincular'}
                variant="goldTint"
                primaryGold={colors.primaryGold}
                onPress={() => setShowLinkModal(true)}
              />
            </View>
          </View>
        </InfoCard>

        <InfoCard className="border border-light-border-color dark:border-dark-border-color">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-base font-bold text-light-text-primary dark:text-dark-text-primary">
              Divisão por Pessoa
            </Text>
            <AnimatedPillAction
              icon="sliders"
              label="Ajustar %"
              variant="iconBg"
              primaryGold={colors.primaryGold}
              onPress={() => setShowManageMembersModal(true)}
            />
          </View>

          <View className="gap-2.5">
            {visibleMemberSummaries.map((ms) => {
              const displayName = getMemberDisplayName(ms.member, 'app');
              const paidExtra = ms.netBalance > 0.009;
              const owes = ms.netBalance < -0.009;

              return (
                <View
                  key={ms.member.id}
                  className="flex-row items-center justify-between rounded-2xl border border-light-border-color bg-light-icon-background p-3.5 dark:border-dark-border-color dark:bg-dark-icon-background">
                  <View className="mr-2 flex-1 flex-row items-center gap-3">
                    <View
                      className="h-10 w-10 items-center justify-center rounded-xl"
                      style={{ backgroundColor: ms.member.color + '20' }}>
                      <Feather
                        name={ms.member.isOwner ? 'user-check' : 'user'}
                        size={18}
                        color={ms.member.color}
                      />
                    </View>
                    <View className="flex-1">
                      <View className="flex-row flex-wrap items-center gap-1.5">
                        <Text
                          className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary"
                          numberOfLines={1}>
                          {displayName}
                        </Text>
                        <View
                          className="rounded-full px-2 py-0.5"
                          style={{ backgroundColor: ms.member.color + '22' }}>
                          <Text
                            className="text-[11px] font-bold"
                            style={{ color: ms.member.color }}>
                            {ms.effectivePercentage.toFixed(2).replace('.', ',')}%
                          </Text>
                        </View>
                        {ms.member.archivedAt != null && (
                          <View className="rounded-full bg-light-card-background px-2 py-0.5 dark:bg-dark-card-background">
                            <Text className="text-[10px] font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                              Arquivado em{' '}
                              {new Date(ms.member.archivedAt).toLocaleDateString('pt-BR')}
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text className="mt-1 text-xs text-light-text-secondary dark:text-dark-text-secondary">
                        Já pagou: {formatCurrency(ms.paidAmount)} · Cota:{' '}
                        {formatCurrency(ms.quotaAmount)}
                      </Text>
                    </View>
                  </View>

                  <View className="items-end">
                    {paidExtra && (
                      <>
                        <Text className="text-sm font-bold text-light-income-color dark:text-dark-income-color">
                          +{formatCurrency(ms.netBalance)}
                        </Text>
                        <Text className="text-[11px] font-semibold text-light-income-color dark:text-dark-income-color">
                          Pagou a mais
                        </Text>
                      </>
                    )}
                    {owes && (
                      <>
                        <Text className="text-sm font-bold text-light-expense-color dark:text-dark-expense-color">
                          -{formatCurrency(Math.abs(ms.netBalance))}
                        </Text>
                        <Text className="text-[11px] font-semibold text-light-expense-color dark:text-dark-expense-color">
                          Deve pagar
                        </Text>
                      </>
                    )}
                    {!paidExtra && !owes && (
                      <Text className="text-xs font-bold text-light-text-secondary dark:text-dark-text-secondary">
                        Quitado
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </InfoCard>

        <InfoCard className="border border-light-border-color dark:border-dark-border-color">
          <View className="mb-3 flex-row items-center gap-2">
            <Feather name="send" size={16} color={colors.primaryGold} />
            <Text className="text-base font-bold text-light-text-primary dark:text-dark-text-primary">
              Para quem enviar neste mês
            </Text>
          </View>

          {summary.transfers.length === 0 ? (
            <Text className="py-1 text-sm text-light-text-secondary dark:text-dark-text-secondary">
              Nenhuma transferência pendente entre os participantes neste mês.
            </Text>
          ) : (
            <View className="gap-2">
              {summary.transfers.map((tr) => (
                <View
                  key={`${tr.fromMember.id}-${tr.toMember.id}`}
                  className="flex-row items-center justify-between rounded-xl border border-light-border-color bg-light-icon-background px-3.5 py-3 dark:border-dark-border-color dark:bg-dark-icon-background">
                  <View className="mr-2 flex-1 flex-row flex-wrap items-center gap-2">
                    <View
                      className="flex-row items-center gap-1.5 rounded-lg px-2 py-1"
                      style={{ backgroundColor: tr.fromMember.color + '22' }}>
                      <View
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: tr.fromMember.color }}
                      />
                      <Text
                        className="text-xs font-bold"
                        style={{ color: tr.fromMember.color }}>
                        {getMemberDisplayName(tr.fromMember, 'app')}
                      </Text>
                    </View>

                    <Feather name="arrow-right" size={14} color={colors.textSecondary} />

                    <View
                      className="flex-row items-center gap-1.5 rounded-lg px-2 py-1"
                      style={{ backgroundColor: tr.toMember.color + '22' }}>
                      <View
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: tr.toMember.color }}
                      />
                      <Text
                        className="text-xs font-bold"
                        style={{ color: tr.toMember.color }}>
                        {getMemberDisplayName(tr.toMember, 'app')}
                      </Text>
                    </View>
                  </View>

                  <Text className="text-base font-bold text-light-text-primary dark:text-dark-text-primary">
                    {formatCurrency(tr.amount)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </InfoCard>

        <View className="flex-row items-center justify-between pt-1">
          <Text className="text-base font-bold text-light-text-primary dark:text-dark-text-primary">
            Contas do Grupo ({totalTransactions})
          </Text>
          <AppButton
            label="Adicionar Conta"
            compact
            onPress={() =>
              router.push(`/(stack)/sharedGroupAddTransaction?sharedGroupId=${group.id}`)
            }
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
            <TransactionItem
              key={tx.id}
              transaction={tx}
              variant="flat"
              askForReceipt={askForReceipt}
              onStatusChanged={refetchAll}
            />
          )}
        />
      </ScrollView>

      {showManageMembersModal && (
        <ManageMemberPercentagesModal
          visible={showManageMembersModal}
          members={detailData.members}
          effectivePercentages={effectivePercentagesMap}
          onSavePercentages={handleSavePercentages}
          onAddMember={handleAddMember}
          onUpdateMemberDetails={handleUpdateMemberDetails}
          onArchiveMember={handleArchiveMember}
          onClose={() => setShowManageMembersModal(false)}
        />
      )}

      {showLinkModal && (
        <SharedSettlementLinkModal
          visible={showLinkModal}
          groupId={group.id}
          groupName={group.name}
          initialYear={year}
          initialMonth={month}
          currentLinkedTxId={consolidatedTx?.id ?? null}
          hasManualLink={hasManualLink}
          currentLinkedDescription={consolidatedTx?.description ?? null}
          onSelectTarget={handleSelectRecurringTarget}
          onUnlinkManual={handleUnlinkManualRecurring}
          onClose={() => setShowLinkModal(false)}
        />
      )}

      {showExportModal && (
        <ExportSharedExcelModal
          visible={showExportModal}
          groupName={group.name}
          minAvailableYear={detailData.minYear}
          maxAvailableYear={detailData.maxYear}
          exporting={exportingExcel}
          onConfirm={handleConfirmExportExcel}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {consolidatedTx && showConsolidatedDetails && (
        <TransactionDetailsModal
          visible={showConsolidatedDetails}
          transaction={consolidatedTx}
          onClose={() => setShowConsolidatedDetails(false)}
          onEdit={() => {
            setShowConsolidatedDetails(false);
            router.push({
              pathname: '/(stack)/editTransaction',
              params: {
                transactionId: consolidatedTx.id,
                categoryId: consolidatedTx.categoryId ?? '',
                categoryName: consolidatedTx.category?.name ?? '',
                categoryIcon: consolidatedTx.category?.icon ?? '',
                categoryColor: consolidatedTx.category?.color ?? '',
                currentAmount: consolidatedTx.amount.toString(),
                currentDescription: consolidatedTx.description,
                currentType: consolidatedTx.type,
                currentDate: consolidatedTx.date.toString(),
                paymentType: consolidatedTx.group?.type ?? 'recurring',
                totalInstallments:
                  consolidatedTx.group?.totalInstallments?.toString() ?? '',
                frequency: consolidatedTx.group?.frequency ?? 'monthly',
                transactionGroupId: consolidatedTx.transactionGroupId ?? '',
                preSelectedScope: 'only_this',
                currentStatus: consolidatedTx.status,
                currentIsSubscription: consolidatedTx.isSubscription ? 'true' : 'false',
                currentConsolidatedSharedGroupId:
                  consolidatedTx.consolidatedSharedGroupId ?? '',
              },
            });
          }}
        />
      )}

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
