import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { AppButton } from 'components/AppButton';
import { ModalShell } from 'components/form/ModalShell';
import { AddMemberForm } from 'components/sharedGroups/AddMemberForm';
import { MemberColorDot } from 'components/sharedGroups/MemberAvatar';
import { MemberPercentageRow } from 'components/sharedGroups/MemberPercentageRow';
import { PercentageTotalBar } from 'components/sharedGroups/PercentageTotalBar';
import { useMemberPercentagesDraft } from 'hooks/sharedGroups/useMemberPercentagesDraft';
import type { SharedGroupMember } from 'types';

interface ManageMemberPercentagesModalProps {
  visible: boolean;
  members: SharedGroupMember[];
  effectivePercentages?: Record<string, number>;
  onSavePercentages: (percentages: Record<string, number>) => void;
  onAddMember: (name: string, color: string) => void;
  onUpdateMemberDetails: (params: {
    memberId: string;
    name?: string;
    alias?: string | null;
    color?: string;
  }) => void;
  onArchiveMember: (member: SharedGroupMember) => void;
  onClose: () => void;
}

/**
 * Modal for managing active member split percentages, adding new participants,
 * editing user alias/member names and individual colors, and archiving members.
 */
export function ManageMemberPercentagesModal({
  visible,
  members,
  effectivePercentages,
  onSavePercentages,
  onAddMember,
  onUpdateMemberDetails,
  onArchiveMember,
  onClose,
}: ManageMemberPercentagesModalProps) {
  const draft = useMemberPercentagesDraft({
    members,
    effectivePercentages,
    onSavePercentages,
    onAddMember,
    onUpdateMemberDetails,
  });

  const handleRequestArchive = (member: SharedGroupMember) => {
    onClose();
    setTimeout(() => {
      onArchiveMember(member);
    }, 220);
  };

  return (
    <ModalShell
      visible={visible}
      onClose={onClose}
      title="Participantes e Porcentagens"
      layout="center"
      maxWidth={480}
      maxHeight="90%"
      closeAccessibilityLabel="Fechar ajuste de porcentagens">
      <ScrollView
        style={{ flexGrow: 0 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <PercentageTotalBar
          totalPct={draft.totalPct}
          isTotalValid={draft.isTotalValid}
          onEqualize={draft.equalize}
        />

        <View className="gap-2.5">
          {draft.activeMembers.map((member) => {
            const isEditing = draft.editingMember?.id === member.id;
            return (
              <MemberPercentageRow
                key={member.id}
                member={member}
                pctValue={draft.pctInputs[member.id] ?? ''}
                onChangePct={(txt) => draft.setMemberPctInput(member.id, txt)}
                canArchive={!member.isOwner && draft.activeMembers.length > 2}
                isEditing={isEditing}
                editText={draft.editText}
                editColor={draft.editColor}
                onChangeEditText={draft.setEditText}
                onChangeEditColor={draft.setEditColor}
                onToggleEdit={() =>
                  isEditing
                    ? draft.cancelEditMember()
                    : draft.startEditMember(member)
                }
                onCommitEdit={draft.commitEditingMember}
                onArchive={() => handleRequestArchive(member)}
              />
            );
          })}
        </View>

        <AddMemberForm
          visible={draft.showAddRow}
          name={draft.newMemberName}
          color={draft.newMemberColor}
          onOpen={() => draft.setShowAddRow(true)}
          onCancel={() => draft.setShowAddRow(false)}
          onChangeName={draft.setNewMemberName}
          onChangeColor={draft.setNewMemberColor}
          onConfirm={draft.confirmAddMember}
        />

        {draft.archivedMembers.length > 0 && (
          <View className="mt-4">
            <Text className="mb-2 text-[11px] font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
              Participantes arquivados (histórico preservado)
            </Text>
            <View className="gap-2">
              {draft.archivedMembers.map((m) => (
                <View
                  key={m.id}
                  className="flex-row items-center justify-between rounded-xl border border-light-border-color bg-light-card-background px-3 py-2.5 dark:border-dark-border-color dark:bg-dark-card-background">
                  <View className="flex-row items-center gap-2">
                    <MemberColorDot color={m.color} />
                    <Text className="text-xs font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                      {m.name}
                    </Text>
                  </View>
                  <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                    Arquivado em{' '}
                    {m.archivedAt
                      ? new Date(m.archivedAt).toLocaleDateString('pt-BR')
                      : '-'}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {!draft.isTotalValid && (
        <Text className="mt-3 text-center text-xs font-semibold text-light-expense-color dark:text-dark-expense-color">
          Ajuste os valores para que a soma feche em 100,00%.
        </Text>
      )}

      <View className="mt-4">
        <AppButton
          label="Salvar Porcentagens"
          onPress={draft.saveSplits}
          disabled={!draft.isTotalValid}
          size="full"
        />
      </View>
    </ModalShell>
  );
}
