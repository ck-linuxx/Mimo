import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { FormField } from 'components/form/FormField';
import { MemberEditorCard } from './MemberEditorCard';
import type { DraftParticipant } from 'hooks/sharedGroups/useDraftParticipants';

interface DraftParticipantsListProps {
  ownerAlias: string;
  ownerColor: string;
  onChangeOwnerAlias: (alias: string) => void;
  onChangeOwnerColor: (color: string) => void;
  drafts: DraftParticipant[];
  previewSplits: Record<string, number>;
  ownerKey: string;
  expandedColorId: string | null;
  onToggleColor: (id: string) => void;
  onUpdateDraft: (tempId: string, patch: Partial<Omit<DraftParticipant, 'tempId'>>) => void;
  onRemoveDraft: (tempId: string) => void;
  onAddDraft: () => void;
  /** Exibe erro em participantes sem nome. */
  showMembersError: boolean;
}

/**
 * Seção "Participantes" da criação de grupo: dono ("Eu") + rascunhos de participantes.
 */
export function DraftParticipantsList({
  ownerAlias,
  ownerColor,
  onChangeOwnerAlias,
  onChangeOwnerColor,
  drafts,
  previewSplits,
  ownerKey,
  expandedColorId,
  onToggleColor,
  onUpdateDraft,
  onRemoveDraft,
  onAddDraft,
  showMembersError,
}: DraftParticipantsListProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <FormField
      label="Participantes"
      hint='Você entra automaticamente como "Eu". Toque no ícone colorido para trocar a cor de cada pessoa.'>
      <View className="gap-3">
        <MemberEditorCard
          title={ownerAlias.trim() ? `${ownerAlias.trim()} (Eu)` : 'Eu (Você)'}
          subtitle="Toque para alterar sua cor"
          color={ownerColor}
          icon="user-check"
          name={ownerAlias}
          namePlaceholder="Seu nome real / Alias (opcional, para tela e Excel)"
          onChangeName={onChangeOwnerAlias}
          onChangeColor={onChangeOwnerColor}
          colorOpen={expandedColorId === ownerKey}
          onToggleColor={() => onToggleColor(ownerKey)}
          percentage={previewSplits[ownerKey] ?? 50}
        />
        {drafts.map((draft, idx) => (
          <MemberEditorCard
            key={draft.tempId}
            title={draft.name.trim() || `Participante ${idx + 2}`}
            subtitle="Toque para alterar a cor"
            color={draft.color}
            icon="user"
            name={draft.name}
            namePlaceholder="Nome do participante"
            onChangeName={(name) => onUpdateDraft(draft.tempId, { name })}
            onChangeColor={(color) => onUpdateDraft(draft.tempId, { color })}
            colorOpen={expandedColorId === draft.tempId}
            onToggleColor={() => onToggleColor(draft.tempId)}
            percentage={previewSplits[draft.tempId] ?? 0}
            hasError={showMembersError && !draft.name.trim()}
            onRemove={drafts.length > 1 ? () => onRemoveDraft(draft.tempId) : undefined}
          />
        ))}
      </View>

      {showMembersError ? (
        <Text className="mt-1.5 text-xs font-medium text-light-expense-color dark:text-dark-expense-color">
          Informe o nome de ao menos mais uma pessoa no grupo
        </Text>
      ) : null}

      <TouchableOpacity
        onPress={onAddDraft}
        activeOpacity={0.8}
        className="mt-3 flex-row items-center justify-center gap-2 rounded-2xl border border-light-border-color bg-light-card-background py-3.5 dark:border-dark-border-color dark:bg-dark-card-background">
        <Feather name="user-plus" size={16} color={colors.primaryGold} />
        <Text className="text-sm font-semibold text-light-primary-gold dark:text-dark-primary-gold">
          Adicionar outra pessoa
        </Text>
      </TouchableOpacity>
    </FormField>
  );
}
