import React from 'react';
import { ActionButton } from 'components/ActionButton';
import { ScreenHeader } from 'components/ScreenHeader';

interface InvestmentHeaderProps {
  title: string;
  onBack: () => void;
  hidden: boolean;
  onTogglePrivacy: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function InvestmentHeader({
  title,
  onBack,
  hidden,
  onTogglePrivacy,
  onRefresh,
  refreshing = false,
}: InvestmentHeaderProps) {
  return (
    <ScreenHeader
      title={title}
      onBack={onBack}
      rightActionCount={onRefresh ? 2 : 1}
      rightActions={
        <>
          {onRefresh && (
            <ActionButton
              icon="refresh-cw"
              onPress={onRefresh}
              disabled={refreshing}
              accessibilityLabel="Atualizar dados"
            />
          )}
          <ActionButton
            icon={hidden ? 'eye-off' : 'eye'}
            onPress={onTogglePrivacy}
            accessibilityLabel={hidden ? 'Mostrar valores' : 'Ocultar valores'}
          />
        </>
      }
    />
  );
}
