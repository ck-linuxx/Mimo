import React, { useState } from 'react';
import { FormField } from 'components/form/FormField';
import { MemberEditorCard } from './MemberEditorCard';

interface OwnerProfileFieldProps {
  alias: string;
  color: string;
  onChangeAlias: (alias: string) => void;
  onChangeColor: (color: string) => void;
}

/**
 * Seção "Seu perfil no grupo" da edição: alias livre e cor individual do membro dono.
 */
export function OwnerProfileField({
  alias,
  color,
  onChangeAlias,
  onChangeColor,
}: OwnerProfileFieldProps) {
  const [colorOpen, setColorOpen] = useState(false);
  return (
    <FormField label="Seu perfil no grupo">
      <MemberEditorCard
        title={alias.trim() ? `${alias.trim()} (Eu)` : 'Eu (Você)'}
        subtitle="Toque para alterar sua cor individual"
        color={color}
        icon="user-check"
        name={alias}
        namePlaceholder="Seu nome real / Alias (para tela e Excel)"
        onChangeName={onChangeAlias}
        onChangeColor={onChangeColor}
        colorOpen={colorOpen}
        onToggleColor={() => setColorOpen((p) => !p)}
      />
    </FormField>
  );
}
