import React from 'react';
import { useRouter } from 'expo-router';
import { TransactionDetailsModal } from 'components/TransactionDetailsModal';
import { ExportSharedExcelModal } from 'components/sharedGroups/ExportSharedExcelModal';
import { ManageMemberPercentagesModal } from 'components/sharedGroups/ManageMemberPercentagesModal';
import { SharedSettlementLinkModal } from 'components/sharedGroups/SharedSettlementLinkModal';
import type {
  SharedGroup,
  SharedGroupMember,
  TransactionWithCategory,
} from 'types';

interface DetailModalsProps {
  group: SharedGroup;
  members: SharedGroupMember[];
  effectivePercentages?: Record<string, number>;
  consolidatedTx: TransactionWithCategory | null;
  hasManualLink: boolean;
  year: number;
  month: number;
  minYear: number;
  maxYear: number;
  exportingExcel: boolean;
  showManageMembersModal: boolean;
  showLinkModal: boolean;
  showExportModal: boolean;
  showConsolidatedDetails: boolean;
  onCloseManageMembers: () => void;
  onCloseLinkModal: () => void;
  onCloseExportModal: () => void;
  onCloseConsolidatedDetails: () => void;
  onSavePercentages: (percentages: Record<string, number>) => void;
  onAddMember: (name: string, color: string) => void;
  onUpdateMemberDetails: (params: {
    memberId: string;
    name?: string;
    alias?: string | null;
    color?: string;
  }) => void;
  onArchiveMember: (member: SharedGroupMember) => void;
  onSelectRecurringTarget: (target: TransactionWithCategory) => void;
  onUnlinkManualRecurring: () => void;
  onConfirmExportExcel: (startYear: number, endYear: number) => void;
}

/**
 * Renders the conditional modals used by `SharedGroupDetailScreen`
 * (member percentages, recurring link, Excel export, and consolidated transaction details).
 */
export function DetailModals({
  group,
  members,
  effectivePercentages,
  consolidatedTx,
  hasManualLink,
  year,
  month,
  minYear,
  maxYear,
  exportingExcel,
  showManageMembersModal,
  showLinkModal,
  showExportModal,
  showConsolidatedDetails,
  onCloseManageMembers,
  onCloseLinkModal,
  onCloseExportModal,
  onCloseConsolidatedDetails,
  onSavePercentages,
  onAddMember,
  onUpdateMemberDetails,
  onArchiveMember,
  onSelectRecurringTarget,
  onUnlinkManualRecurring,
  onConfirmExportExcel,
}: DetailModalsProps) {
  const router = useRouter();

  return (
    <>
      {showManageMembersModal && (
        <ManageMemberPercentagesModal
          visible={showManageMembersModal}
          members={members}
          effectivePercentages={effectivePercentages}
          onSavePercentages={onSavePercentages}
          onAddMember={onAddMember}
          onUpdateMemberDetails={onUpdateMemberDetails}
          onArchiveMember={onArchiveMember}
          onClose={onCloseManageMembers}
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
          onSelectTarget={onSelectRecurringTarget}
          onUnlinkManual={onUnlinkManualRecurring}
          onClose={onCloseLinkModal}
        />
      )}

      {showExportModal && (
        <ExportSharedExcelModal
          visible={showExportModal}
          groupName={group.name}
          minAvailableYear={minYear}
          maxAvailableYear={maxYear}
          exporting={exportingExcel}
          onConfirm={onConfirmExportExcel}
          onClose={onCloseExportModal}
        />
      )}

      {consolidatedTx && showConsolidatedDetails && (
        <TransactionDetailsModal
          visible={showConsolidatedDetails}
          transaction={consolidatedTx}
          onClose={onCloseConsolidatedDetails}
          onEdit={() => {
            onCloseConsolidatedDetails();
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
    </>
  );
}
