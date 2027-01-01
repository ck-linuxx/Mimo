import React from 'react';
import { ActionButton } from 'components/ActionButton';

interface DetailHeaderActionsProps {
  onExport: () => void;
  onEdit: () => void;
}

/**
 * Header action buttons (Excel export and group edit) for `SharedGroupDetailScreen`.
 */
export function DetailHeaderActions({ onExport, onEdit }: DetailHeaderActionsProps) {
  return (
    <>
      <ActionButton
        icon="share-2"
        accessibilityLabel="Compartilhar planilha Excel"
        onPress={onExport}
      />
      <ActionButton
        icon="edit-2"
        accessibilityLabel="Editar grupo"
        onPress={onEdit}
      />
    </>
  );
}
