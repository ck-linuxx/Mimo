import React, { useCallback } from 'react';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { ScreenHeader } from 'components/ScreenHeader';
import { AppButton } from 'components/AppButton';
import { CustomAlert } from 'components/CustomAlert';
import { FormField } from 'components/form/FormField';
import { FormTextField } from 'components/form/FormTextField';
import { GroupPreviewHeader } from 'components/sharedGroups/form/GroupPreviewHeader';
import { DraftParticipantsList } from 'components/sharedGroups/form/DraftParticipantsList';
import { GroupDefaultsFields } from 'components/sharedGroups/form/GroupDefaultsFields';
import { GroupAppearanceFields } from 'components/sharedGroups/form/GroupAppearanceFields';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { useCustomAlert } from 'hooks/useCustomAlert';
import { useSharedGroupForm } from 'hooks/sharedGroups/useSharedGroupForm';
import { OWNER_DRAFT_KEY, useDraftParticipants } from 'hooks/sharedGroups/useDraftParticipants';
import { consumeSelectionCallback } from 'utils/selectionStore';
import type { SharedGroup } from 'types';
import { createSharedGroup } from 'services/sharedGroups/sharedGroupService';

/**
 * Stack screen for creating a shared expense group following the standard app form layout.
 */
export default function SharedGroupCreateScreen() {
  const router = useRouter();
  const { formMaxWidth } = useBreakpoint();
  const { alertConfig, visible, hideAlert, showError, showSuccess } = useCustomAlert();

  const form = useSharedGroupForm();
  const participants = useDraftParticipants(form.ownerColor);
  const { filled } = participants;
  const hasMembersError = form.attemptedSubmit && filled.length === 0;

  const handleCreate = useCallback(() => {
    form.setAttemptedSubmit(true);
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      showError('Nome obrigatório', 'Informe o nome do grupo compartilhado antes de continuar.');
      return;
    }
    if (filled.length === 0) {
      showError(
        'Adicione participantes',
        'Informe o nome de ao menos mais uma pessoa para dividir as despesas com você.'
      );
      return;
    }

    form.setSubmitting(true);
    try {
      const created = createSharedGroup({
        name: trimmedName,
        description: form.description,
        icon: form.icon,
        color: form.color,
        categoryId: form.category?.id ?? null,
        accountId: form.account?.id ?? null,
        ownerAlias: form.ownerAlias.trim() || null,
        ownerColor: form.ownerColor,
        otherMembers: filled.map((m) => ({ name: m.name.trim(), color: m.color })),
      });
      const selectionCb = consumeSelectionCallback<SharedGroup>('sharedGroup');
      if (selectionCb) {
        selectionCb(created);
        router.dismiss(2);
        return;
      }
      showSuccess('Grupo criado!', 'O grupo compartilhado já está pronto para uso.', 1400);
      setTimeout(() => {
        router.replace(`/(stack)/sharedGroupDetail?id=${created.id}`);
      }, 1450);
    } catch (e) {
      showError('Erro ao criar grupo', e instanceof Error ? e.message : 'Erro inesperado');
    } finally {
      form.setSubmitting(false);
    }
  }, [form, filled, router, showError, showSuccess]);

  return (
    <ScreenWrapper maxWidth={formMaxWidth ?? 640}>
      <ScreenHeader title="Novo Grupo" onBack={() => router.back()} />
      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled">
        <GroupPreviewHeader
          name={form.name}
          icon={form.icon}
          color={form.color}
          participantCount={1 + filled.length}
        />

        <FormField label="Nome" error={form.hasNameError ? 'Informe o nome do grupo' : null}>
          <FormTextField
            value={form.name}
            onChangeText={form.setName}
            placeholder="Ex: Contas da Casa"
            maxLength={40}
            hasError={form.hasNameError}
          />
        </FormField>

        <FormField label="Descrição" optional>
          <FormTextField
            value={form.description}
            onChangeText={form.setDescription}
            placeholder="Ex: Rateio mensal de aluguel, luz e mercado"
            maxLength={120}
            multiline
          />
        </FormField>

        <DraftParticipantsList
          ownerAlias={form.ownerAlias}
          ownerColor={form.ownerColor}
          onChangeOwnerAlias={form.setOwnerAlias}
          onChangeOwnerColor={form.setOwnerColor}
          drafts={participants.drafts}
          previewSplits={participants.previewSplits}
          ownerKey={OWNER_DRAFT_KEY}
          expandedColorId={participants.expandedColorId}
          onToggleColor={participants.toggleColor}
          onUpdateDraft={participants.updateDraft}
          onRemoveDraft={participants.removeDraft}
          onAddDraft={participants.addDraft}
          showMembersError={hasMembersError}
        />

        <GroupDefaultsFields
          category={form.category}
          account={form.account}
          onChangeCategory={form.setCategory}
          onChangeAccount={form.setAccount}
        />

        <GroupAppearanceFields
          color={form.color}
          icon={form.icon}
          onChangeColor={form.setColor}
          onChangeIcon={form.setIcon}
        />

        <AppButton
          label="Criar Grupo"
          loadingLabel="Criando..."
          loading={form.submitting}
          onPress={handleCreate}
        />
      </ScrollView>
      <CustomAlert
        visible={visible}
        type={alertConfig?.type}
        title={alertConfig?.title ?? ''}
        message={alertConfig?.message}
        buttons={alertConfig?.buttons}
        autoClose={alertConfig?.autoClose}
        onClose={hideAlert}
      />
    </ScreenWrapper>
  );
}
