import { useCallback } from 'react';
import { archiveSharedGroup } from 'services/sharedGroups/sharedGroupService';

interface UseArchiveSharedGroupParams {
  showDestructive: (
    title: string,
    message: string,
    onConfirm: () => void,
    onCancel?: () => void,
    confirmText?: string
  ) => void;
  showSuccess: (title: string, message?: string, autoCloseMs?: number) => void;
  showError: (title: string, message?: string) => void;
  onArchived?: () => void;
}

/**
 * Provides a confirmation prompt and handler to archive a shared group.
 */
export function useArchiveSharedGroup({
  showDestructive,
  showSuccess,
  showError,
  onArchived,
}: UseArchiveSharedGroupParams) {
  const confirmArchiveGroup = useCallback(
    (groupId: string, groupName: string) => {
      showDestructive(
        'Arquivar grupo?',
        `Deseja arquivar "${groupName}"?\n\nTodo o histórico é preservado, o grupo sai das listagens ativas e as cobranças consolidadas futuras automáticas passam para canceladas (recorrências manuais são apenas desvinculadas).`,
        () => {
          try {
            archiveSharedGroup(groupId);
            onArchived?.();
            showSuccess('Grupo arquivado!', undefined, 1100);
          } catch (e) {
            showError(
              'Erro ao arquivar',
              e instanceof Error ? e.message : 'Erro inesperado'
            );
          }
        },
        undefined,
        'Arquivar'
      );
    },
    [onArchived, showDestructive, showError, showSuccess]
  );

  return { confirmArchiveGroup };
}
