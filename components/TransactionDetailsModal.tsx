import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { desc, eq } from 'drizzle-orm';
import { db } from 'db/client';
import { pluggyTransactions } from 'db/schema';
import { darkColors, lightColors } from 'themes/colors';
import { useTheme } from 'themes';
import { TransactionStatusEnum, TransactionTypeEnum, GroupTypeEnum } from 'types';
import { AttachmentViewer } from 'components/AttachmentViewer';
import { TransactionAttachmentsSection } from 'components/TransactionAttachmentsSection';
import { TransactionDetailsHeader } from 'components/TransactionDetailsHeader';
import { BankDivergenceAccordion } from 'components/pluggy/BankDivergenceAccordion';
import { LinkedPluggyTransactionsCard } from 'components/pluggy/LinkedPluggyTransactionsCard';
import { LinkedSharedTransactionsCard } from 'components/sharedGroups/LinkedSharedTransactionsCard';
import { useAttachments } from 'hooks/useAttachments';
import { useGroupPaidCount } from 'hooks/transactions/useGroupPaidCount';
import { useGroupAttachments } from 'hooks/attachments/useGroupAttachments';
import type { TransactionWithCategory, Attachment } from 'types';
import { formatFullDate } from 'utils/calendar';
import { paginateItems } from 'utils/pagination';
import { getMemberDisplayName } from 'utils/sharedGroups/sharedCalculations';
import { useBreakpoint } from 'hooks/useBreakpoint';

interface TransactionDetailsModalProps {
  visible: boolean;
  transaction: TransactionWithCategory;
  onClose: () => void;
  onEdit: () => void;
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  value: string;
}) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <View className="flex-row items-center py-3">
      <View className="mr-3 h-10 w-10 items-center justify-center rounded-[10px] bg-light-icon-background dark:bg-dark-icon-background">
        <Feather name={icon} size={18} color={colors.textSecondary} />
      </View>
      <View className="flex-1">
        <Text className="text-[11px] uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
          {label}
        </Text>
        <Text className="mt-0.5 text-[15px] font-semibold text-light-text-primary dark:text-dark-text-primary">
          {value}
        </Text>
      </View>
    </View>
  );
}

/**
 * Full-detail modal for a transaction, showing summary, payment metadata,
 * Pluggy bank divergence/linked items, and attachments.
 */
export function TransactionDetailsModal({
  visible,
  transaction,
  onClose,
  onEdit,
}: TransactionDetailsModalProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const { isTablet } = useBreakpoint();
  const [selectedAttachment, setSelectedAttachment] = useState<Attachment | null>(null);
  const [linkedPage, setLinkedPage] = useState(0);
  const [linkedPageSize, setLinkedPageSize] = useState(3);
  const [lastTxKey, setLastTxKey] = useState<string | null>(null);

  const txKey = visible ? transaction.id : null;
  if (txKey !== lastTxKey) {
    setLastTxKey(txKey);
    if (txKey) {
      setLinkedPage(0);
    }
  }

  const linkedPluggyItems = useMemo(() => {
    if (!visible) return [];
    try {
      const byImportedId = db
        .select()
        .from(pluggyTransactions)
        .where(eq(pluggyTransactions.importedTransactionId, transaction.id))
        .orderBy(desc(pluggyTransactions.date))
        .all();
      if (byImportedId.length > 0) return byImportedId;
      if (!transaction.externalId) return [];
      const byExtId = db
        .select()
        .from(pluggyTransactions)
        .where(eq(pluggyTransactions.externalId, transaction.externalId))
        .get();
      return byExtId ? [byExtId] : [];
    } catch {
      return [];
    }
  }, [visible, transaction.id, transaction.externalId]);

  const pluggyStaging = linkedPluggyItems[0] ?? null;

  const totalLinkedAmount = useMemo(
    () => linkedPluggyItems.reduce((acc, it) => acc + it.amount, 0),
    [linkedPluggyItems]
  );

  const { items: paginatedLinkedItems, safePage: safeLinkedPage } = useMemo(
    () => paginateItems(linkedPluggyItems, linkedPage, linkedPageSize),
    [linkedPluggyItems, linkedPage, linkedPageSize]
  );

  const hasBankDivergence = useMemo(() => {
    if (linkedPluggyItems.length === 0) return false;
    if (linkedPluggyItems.some((it) => it.bankChangedAt != null)) return true;
    const amountDiff = Math.abs(totalLinkedAmount - transaction.amount) > 0.009;
    if (linkedPluggyItems.length === 1 && pluggyStaging) {
      const dateDiff = Math.abs(pluggyStaging.date - transaction.date) >= 24 * 60 * 60 * 1000;
      return amountDiff || dateDiff;
    }
    return amountDiff;
  }, [linkedPluggyItems, pluggyStaging, totalLinkedAmount, transaction.amount, transaction.date]);

  const { data: allAttachments, loading: loadingAttachments } = useAttachments(
    visible ? transaction.id : undefined
  );

  const isPaid = transaction.status === TransactionStatusEnum.Paid;
  const isIncome = transaction.type === TransactionTypeEnum.Income;
  const hasGroup = !!transaction.transactionGroupId;
  const isInstallment = transaction.group?.type === GroupTypeEnum.Installment;

  const { paidCount } = useGroupPaidCount(
    visible && hasGroup ? transaction.transactionGroupId : null
  );

  const groupAttachments = useGroupAttachments(
    visible && hasGroup ? transaction.transactionGroupId : null
  );

  const receipt = allAttachments.find((a) => a.isReceipt) ?? null;
  const annexes = hasGroup ? groupAttachments.data : allAttachments.filter((a) => !a.isReceipt);
  const loadingAnnexes = hasGroup ? groupAttachments.loading : loadingAttachments;

  const paymentLabel = (() => {
    if (!hasGroup) return 'Pagamento único';
    if (isInstallment) {
      return `Parcelada ${transaction.installmentNumber ?? '-'}/${transaction.group?.totalInstallments ?? '-'}`;
    }
    return 'Recorrente';
  })();

  let paymentIcon: React.ComponentProps<typeof Feather>['name'] = 'repeat';
  if (!hasGroup) {
    paymentIcon = 'check-circle';
  } else if (isInstallment) {
    paymentIcon = 'credit-card';
  }

  return (
    <>
      <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
        <View
          className={isTablet ? 'flex-1 justify-center' : 'flex-1 justify-end'}
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <View
            className={
              isTablet
                ? 'my-10 max-h-[85%] w-full self-center overflow-hidden rounded-3xl bg-light-background dark:bg-dark-background'
                : 'mt-12 flex-1 overflow-hidden rounded-t-3xl bg-light-background dark:bg-dark-background'
            }
            style={isTablet ? { maxWidth: 600, gap: 8 } : { gap: 8 }}>
            <TransactionDetailsHeader
              transaction={transaction}
              isIncome={isIncome}
              isPaid={isPaid}
              onEdit={() => {
                onClose();
                onEdit();
              }}
              onClose={onClose}
            />

            <ScrollView
              className="flex-1"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}>
              <View className="mb-4 rounded-2xl bg-light-card-background p-4 dark:bg-dark-card-background">
                <Text className="mb-2 text-xs font-bold uppercase tracking-wider text-light-text-primary dark:text-dark-text-primary">
                  Informações
                </Text>
                <View className="border-t border-light-icon-background pt-2 dark:border-dark-icon-background">
                  <InfoRow icon="calendar" label="Data" value={formatFullDate(transaction.date)} />
                  <View className="h-[1px] bg-light-icon-background dark:bg-dark-icon-background" />
                  <InfoRow icon={paymentIcon} label="Tipo de pagamento" value={paymentLabel} />

                  {transaction.sharedMember && (
                    <>
                      <View className="h-[1px] bg-light-icon-background dark:bg-dark-icon-background" />
                      <InfoRow
                        icon="user"
                        label="Responsável na Conta"
                        value={getMemberDisplayName(transaction.sharedMember, 'app')}
                      />
                    </>
                  )}

                  {pluggyStaging && hasBankDivergence && (
                    <BankDivergenceAccordion
                      linkedItems={linkedPluggyItems}
                      totalLinkedAmount={totalLinkedAmount}
                    />
                  )}

                  {isInstallment && transaction.group && (
                    <>
                      <View className="h-[1px] bg-light-icon-background dark:bg-dark-icon-background" />
                      <View className="flex-row items-center py-3">
                        <View className="mr-3 h-10 w-10 items-center justify-center rounded-[10px] bg-light-icon-background dark:bg-dark-icon-background">
                          <Feather name="layers" size={18} color={colors.textSecondary} />
                        </View>
                        <View className="flex-1">
                          <Text className="text-[11px] uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                            Progresso
                          </Text>
                          <View className="mt-1.5 flex-row items-center">
                            <View className="mr-3 h-1.5 flex-1 rounded-sm bg-light-icon-background dark:bg-dark-icon-background">
                              <View
                                className="h-1.5 rounded-sm bg-light-primary-gold dark:bg-dark-primary-gold"
                                style={{
                                  width: `${(paidCount / (transaction.group.totalInstallments ?? 1)) * 100}%`,
                                }}
                              />
                            </View>
                            <Text className="font-semibold text-light-text-primary dark:text-dark-text-primary">
                              {paidCount}/{transaction.group.totalInstallments}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <View className="h-[1px] bg-light-icon-background dark:bg-dark-icon-background" />
                      <InfoRow
                        icon="hash"
                        label="Parcela"
                        value={`${transaction.installmentNumber ?? '-'} de ${transaction.group.totalInstallments ?? '-'}`}
                      />
                    </>
                  )}
                </View>
              </View>

              <TransactionAttachmentsSection
                isPaid={isPaid}
                receipt={receipt}
                annexes={annexes}
                loadingAttachments={loadingAttachments}
                loadingAnnexes={loadingAnnexes}
                hasBottomMargin={
                  linkedPluggyItems.length > 0 || !!transaction.consolidatedSharedGroupId
                }
                onSelectAttachment={setSelectedAttachment}
              />

              {transaction.consolidatedSharedGroupId && (
                <View className={linkedPluggyItems.length > 0 ? 'mb-4' : undefined}>
                  <LinkedSharedTransactionsCard
                    sharedGroupId={transaction.consolidatedSharedGroupId}
                    consolidatedPeriod={transaction.consolidatedPeriod ?? null}
                    fallbackDate={transaction.date}
                  />
                </View>
              )}

              {linkedPluggyItems.length > 0 && (
                <LinkedPluggyTransactionsCard
                  items={linkedPluggyItems}
                  paginatedItems={paginatedLinkedItems}
                  totalAmount={totalLinkedAmount}
                  isIncome={isIncome}
                  page={safeLinkedPage}
                  pageSize={linkedPageSize}
                  onPageChange={setLinkedPage}
                  onPageSizeChange={setLinkedPageSize}
                  categoryIcon={transaction.category?.icon}
                  categoryColor={transaction.category?.color}
                  categoryName={transaction.category?.name}
                />
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {selectedAttachment && (
        <AttachmentViewer
          attachment={selectedAttachment}
          visible
          onClose={() => setSelectedAttachment(null)}
        />
      )}
    </>
  );
}
