import { useCallback } from 'react';
import {
  addSharedGroupMember,
  archiveSharedGroupMember,
  linkExistingRecurringTransactionToSharedGroup,
  unlinkRecurringTransactionFromSharedGroup,
  updateSharedGroupMemberDetails,
  updateSharedGroupPercentages,
} from 'services/sharedGroups/sharedGroupService';
import { formatCurrency } from 'utils/formatCurrency';
import type { SharedGroup, SharedGroupMember, TransactionWithCategory } from 'types';

interface UseSharedGroupDetailActionsParams {
  groupId: string | undefined;
  group: SharedGroup | null;
  consolidatedTransaction: TransactionWithCategory | null;
  year: number;
  month: number;
  refetchAll: () => void;
  exportExcel: (
    params: {
      groupId: string;
      startYear: number;
      endYear: number;
      onBeforeShare?: () => Promise<void>;
    },
    onSuccess?: () => void,
    onError?: (errMsg: string) => void
  ) => void;
  closeManageMembersModal: () => void;
  closeExportModal: () => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
  showSuccess: (title: string, message?: string) => void;
  showError: (title: string, message?: string) => void;
}

/**
 * Encapsulates all mutation and export handlers for `SharedGroupDetailScreen`.
 */
export function useSharedGroupDetailActions({
  groupId,
  group,
  consolidatedTransaction,
  year,
  month,
  refetchAll,
  exportExcel,
  closeManageMembersModal,
  closeExportModal,
  showConfirm,
  showSuccess,
  showError,
}: UseSharedGroupDetailActionsParams) {
  const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Erro inesperado');

  const handleSelectRecurringTarget = useCallback(
    (target: TransactionWithCategory) => {
      if (!groupId || !group) return;
      const dateStr = new Date(target.date).toLocaleDateString('pt-BR');
      showConfirm(
        'Vincular transação recorrente?',
        `Deseja vincular o rateio de "${group.name}" à transação recorrente "${target.description}" (${dateStr} · ${formatCurrency(target.amount)})?\n\nEsta transação e todas as ocorrências futuras dessa recorrência passarão a mostrar automaticamente sua parte atualizada neste grupo.`,
        () => {
          try {
            linkExistingRecurringTransactionToSharedGroup({ groupId, targetTransactionId: target.id });
            refetchAll();
            showSuccess('Recorrência vinculada!', 'Esta ocorrência e as futuras foram sincronizadas com o grupo.');
          } catch (e) {
            showError('Erro ao vincular', errMsg(e));
          }
        }
      );
    },
    [groupId, group, refetchAll, showConfirm, showError, showSuccess]
  );

  const handleUnlinkManualRecurring = useCallback(() => {
    if (!groupId || !group || !consolidatedTransaction) return;
    const dateStr = new Date(consolidatedTransaction.date).toLocaleDateString('pt-BR');
    showConfirm(
      'Desvincular recorrência manual?',
      `Deseja desvincular "${consolidatedTransaction.description}" (${dateStr} · ${formatCurrency(consolidatedTransaction.amount)}) do grupo "${group.name}" a partir deste mês e voltar ao lançamento automático?`,
      () => {
        try {
          unlinkRecurringTransactionFromSharedGroup({ groupId, year, month });
          refetchAll();
          showSuccess('Vínculo restaurado!', 'O grupo voltou a gerenciar automaticamente o lançamento consolidado.');
        } catch (e) {
          showError('Erro ao desvincular', errMsg(e));
        }
      }
    );
  }, [groupId, year, month, group, consolidatedTransaction, refetchAll, showConfirm, showError, showSuccess]);

  const handleSavePercentages = useCallback(
    (percentages: Record<string, number>) => {
      if (!groupId) return;
      try {
        updateSharedGroupPercentages({ groupId, percentages, year, month });
        closeManageMembersModal();
        refetchAll();
        showSuccess('Porcentagens atualizadas!');
      } catch (e) {
        showError('Erro ao salvar', errMsg(e));
      }
    },
    [groupId, year, month, closeManageMembersModal, refetchAll, showError, showSuccess]
  );

  const handleAddMember = useCallback(
    (memberName: string, memberColor: string) => {
      if (!groupId) return;
      try {
        addSharedGroupMember({ groupId, name: memberName, color: memberColor, year, month });
        refetchAll();
        showSuccess('Participante adicionado', 'As porcentagens ativas foram reajustadas.');
      } catch (e) {
        showError('Erro ao adicionar', errMsg(e));
      }
    },
    [groupId, year, month, refetchAll, showError, showSuccess]
  );

  const handleUpdateMemberDetails = useCallback(
    (params: { memberId: string; name?: string; alias?: string | null; color?: string }) => {
      try {
        updateSharedGroupMemberDetails(params);
        refetchAll();
      } catch (e) {
        showError('Erro ao atualizar', errMsg(e));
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
            showError('Erro ao arquivar', errMsg(e));
          }
        }
      );
    },
    [refetchAll, showConfirm, showError, showSuccess]
  );

  const handleConfirmExportExcel = useCallback(
    (startYear: number, endYear: number) => {
      if (!groupId || !group) return;
      exportExcel(
        {
          groupId,
          startYear,
          endYear,
          onBeforeShare: () =>
            new Promise<void>((resolve) => {
              closeExportModal();
              setTimeout(resolve, 220);
            }),
        },
        () => closeExportModal(),
        (msg) => {
          closeExportModal();
          setTimeout(() => showError('Erro ao exportar Excel', msg), 220);
        }
      );
    },
    [groupId, group, exportExcel, closeExportModal, showError]
  );

  return {
    handleSelectRecurringTarget,
    handleUnlinkManualRecurring,
    handleSavePercentages,
    handleAddMember,
    handleUpdateMemberDetails,
    handleArchiveMember,
    handleConfirmExportExcel,
  };
}
