import React, { useCallback, useMemo } from 'react';
import { ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { ScreenHeader } from 'components/ScreenHeader';
import { AppButton } from 'components/AppButton';
import { CustomAlert } from 'components/CustomAlert';
import { FormField } from 'components/form/FormField';
import { FormTextField } from 'components/form/FormTextField';
import { GroupPreviewHeader } from 'components/sharedGroups/form/GroupPreviewHeader';
import { OwnerProfileField } from 'components/sharedGroups/form/OwnerProfileField';
import { GroupDefaultsFields } from 'components/sharedGroups/form/GroupDefaultsFields';
import { GroupAppearanceFields } from 'components/sharedGroups/form/GroupAppearanceFields';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { useCustomAlert } from 'hooks/useCustomAlert';
import { useSharedGroupForm } from 'hooks/sharedGroups/useSharedGroupForm';
import {
  DEFAULT_SHARED_GROUP_FORM,
  getSharedGroupFormInitialData,
} from 'services/sharedGroups/sharedGroupQueries';
import { updateSharedGroupMeta } from 'services/sharedGroups/sharedGroupService';

/**
 * Stack screen for editing an existing shared group's metadata and the owner's alias/color.
 */
export default function SharedGroupEditScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { formMaxWidth } = useBreakpoint();
  const { alertConfig, visible, hideAlert, showError, showSuccess } = useCustomAlert();

  const initialData = useMemo(
    () => (id ? getSharedGroupFormInitialData(id) : DEFAULT_SHARED_GROUP_FORM),
    [id]
  );
  const form = useSharedGroupForm(initialData);

  const handleSave = useCallback(() => {
    if (!id) return;
    form.setAttemptedSubmit(true);
    if (!form.name.trim()) {
      showError('Nome obrigatório', 'Informe o nome do grupo compartilhado.');
      return;
    }

    form.setSubmitting(true);
    try {
      updateSharedGroupMeta({
        groupId: id,
        name: form.name.trim(),
        description: form.description,
        icon: form.icon,
        color: form.color,
        categoryId: form.category?.id ?? null,
        accountId: form.account?.id ?? null,
        ownerAlias: form.ownerAlias.trim() || null,
        ownerColor: form.ownerColor,
      });
      showSuccess('Grupo atualizado!', undefined, 1500);
      setTimeout(() => router.back(), 1550);
    } catch (e) {
      showError('Erro ao salvar', e instanceof Error ? e.message : 'Erro inesperado');
    } finally {
      form.setSubmitting(false);
    }
  }, [id, form, router, showError, showSuccess]);

  return (
    <ScreenWrapper maxWidth={formMaxWidth ?? 640}>
      <ScreenHeader title="Editar Grupo" onBack={() => router.back()} />
      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled">
        <GroupPreviewHeader name={form.name} icon={form.icon} color={form.color} />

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
            placeholder="Observações do grupo..."
            maxLength={120}
            multiline
          />
        </FormField>

        <OwnerProfileField
          alias={form.ownerAlias}
          color={form.ownerColor}
          onChangeAlias={form.setOwnerAlias}
          onChangeColor={form.setOwnerColor}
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
          label="Salvar Alterações"
          loadingLabel="Salvando..."
          loading={form.submitting}
          onPress={handleSave}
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
