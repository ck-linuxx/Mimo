import React, { useCallback, useMemo, useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput as RNTextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { ScreenHeader } from 'components/ScreenHeader';
import { AppButton } from 'components/AppButton';
import { CustomAlert } from 'components/CustomAlert';
import { ColorPickerCarousel, IconPickerGrid } from 'components/IconPickerGrid';
import { EntityIcon } from 'components/bank/BankLogo';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { useCustomAlert } from 'hooks/useCustomAlert';
import { PRESET_COLORS } from 'utils/categoryConstants';
import { consumeSelectionCallback, setSelectionCallback } from 'utils/selectionStore';
import { generateId } from 'utils/generateId';
import { ACCOUNT_TYPE_LABELS } from 'utils/transactionLabels';
import {
  AccountTypeEnum,
  TransactionTypeEnum,
  type Account,
  type Category,
  type SharedGroup,
} from 'types';
import { createSharedGroup } from 'services/sharedGroups/sharedGroupService';
import {
  computeEqualPercentages,
  pickNextMemberColor,
} from 'utils/sharedGroups/sharedCalculations';

interface DraftParticipant {
  tempId: string;
  name: string;
  color: string;
}

/**
 * Stack screen for creating a shared expense group following the standard app form layout.
 */
export default function SharedGroupCreateScreen() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();
  const { formMaxWidth } = useBreakpoint();
  const { alertConfig, visible, hideAlert, showError, showSuccess } = useCustomAlert();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(PRESET_COLORS[0]);
  const [selectedIcon, setSelectedIcon] = useState<string>('home');
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);

  const [ownerAlias, setOwnerAlias] = useState('');
  const [ownerColor, setOwnerColor] = useState<string>(PRESET_COLORS[2]);
  const [expandedColorMemberId, setExpandedColorMemberId] = useState<string | null>(null);
  const [otherMembers, setOtherMembers] = useState<DraftParticipant[]>([
    {
      tempId: generateId(),
      name: '',
      color: PRESET_COLORS[9],
    },
  ]);
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const previewSplits = useMemo(() => {
    const ownerKey = '__owner__';
    const ids = [ownerKey, ...otherMembers.map((m) => m.tempId)];
    return computeEqualPercentages(ids, ownerKey);
  }, [otherMembers]);

  const filledOthers = useMemo(
    () => otherMembers.filter((m) => m.name.trim().length > 0),
    [otherMembers]
  );

  const hasNameError = attemptedSubmit && name.trim().length === 0;
  const hasMembersError = attemptedSubmit && filledOthers.length === 0;

  const handleAddParticipantDraft = useCallback(() => {
    setOtherMembers((prev) => {
      const nextColor = pickNextMemberColor([ownerColor, ...prev.map((p) => p.color)]);
      return [
        ...prev,
        {
          tempId: generateId(),
          name: '',
          color: nextColor,
        },
      ];
    });
  }, [ownerColor]);

  const handleRemoveParticipantDraft = useCallback((tempId: string) => {
    setOtherMembers((prev) =>
      prev.length <= 1 ? prev : prev.filter((p) => p.tempId !== tempId)
    );
  }, []);

  const handleUpdateDraft = useCallback(
    (tempId: string, patch: Partial<Omit<DraftParticipant, 'tempId'>>) => {
      setOtherMembers((prev) =>
        prev.map((p) => (p.tempId === tempId ? { ...p, ...patch } : p))
      );
    },
    []
  );

  const handleCreate = useCallback(() => {
    setAttemptedSubmit(true);
    const trimmedName = name.trim();
    if (!trimmedName) {
      showError(
        'Nome obrigatório',
        'Informe o nome do grupo compartilhado antes de continuar.'
      );
      return;
    }

    if (filledOthers.length === 0) {
      showError(
        'Adicione participantes',
        'Informe o nome de ao menos mais uma pessoa para dividir as despesas com você.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = createSharedGroup({
        name: trimmedName,
        description,
        icon: selectedIcon,
        color: selectedColor,
        categoryId: selectedCategory?.id ?? null,
        accountId: selectedAccount?.id ?? null,
        ownerAlias: ownerAlias.trim() || null,
        ownerColor,
        otherMembers: filledOthers.map((m) => ({
          name: m.name.trim(),
          color: m.color,
        })),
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
      setSubmitting(false);
    }
  }, [
    name,
    description,
    selectedIcon,
    selectedColor,
    selectedCategory,
    selectedAccount,
    ownerAlias,
    ownerColor,
    filledOthers,
    router,
    showError,
    showSuccess,
  ]);

  return (
    <ScreenWrapper maxWidth={formMaxWidth ?? 640}>
      <ScreenHeader title="Novo Grupo" onBack={() => router.back()} />

      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled">
        <View className="mb-8 items-center">
          <View
            className="mb-3 h-24 w-24 items-center justify-center rounded-3xl"
            style={{ backgroundColor: selectedColor + '25' }}>
            <Feather
              name={selectedIcon as React.ComponentProps<typeof Feather>['name']}
              size={40}
              color={selectedColor}
            />
          </View>
          <Text
            className={
              name.trim()
                ? 'text-center text-lg font-semibold text-light-text-primary dark:text-dark-text-primary'
                : 'text-center text-lg font-semibold text-light-text-secondary dark:text-dark-text-secondary'
            }>
            {name.trim() || 'Nome do grupo'}
          </Text>
          <Text className="mt-1 text-sm text-light-text-secondary dark:text-dark-text-secondary">
            {1 + filledOthers.length}{' '}
            {1 + filledOthers.length === 1 ? 'participante' : 'participantes'}
          </Text>
        </View>

        <View className="mb-6">
          <Text className="mb-3 text-base font-semibold text-light-text-primary dark:text-dark-text-primary">
            Nome
          </Text>
          <View
            className={
              hasNameError
                ? 'h-[52px] justify-center rounded-2xl border border-light-expense-color bg-light-card-background px-4 dark:border-dark-expense-color dark:bg-dark-card-background'
                : 'h-[52px] justify-center rounded-2xl border border-light-border-color bg-light-card-background px-4 dark:border-dark-border-color dark:bg-dark-card-background'
            }>
            <RNTextInput
              className="text-base text-light-text-primary dark:text-dark-text-primary"
              placeholder="Ex: Contas da Casa"
              placeholderTextColor={colors.textSecondary}
              value={name}
              onChangeText={setName}
              maxLength={40}
              autoCorrect={false}
            />
          </View>
          {hasNameError && (
            <Text className="mt-1.5 text-xs font-medium text-light-expense-color dark:text-dark-expense-color">
              Informe o nome do grupo
            </Text>
          )}
        </View>

        <View className="mb-6">
          <Text className="mb-3 text-base font-semibold text-light-text-primary dark:text-dark-text-primary">
            Descrição{' '}
            <Text className="font-normal text-light-text-secondary dark:text-dark-text-secondary">
              (opcional)
            </Text>
          </Text>
          <View className="rounded-2xl border border-light-border-color bg-light-card-background px-4 py-3 dark:border-dark-border-color dark:bg-dark-card-background">
            <RNTextInput
              className="text-base text-light-text-primary dark:text-dark-text-primary"
              placeholder="Ex: Rateio mensal de aluguel, luz e mercado"
              placeholderTextColor={colors.textSecondary}
              value={description}
              onChangeText={setDescription}
              maxLength={120}
              multiline
              autoCorrect={false}
            />
          </View>
        </View>

        <View className="mb-6">
          <Text className="mb-1 text-base font-semibold text-light-text-primary dark:text-dark-text-primary">
            Participantes
          </Text>
          <Text className="mb-3 text-xs text-light-text-secondary dark:text-dark-text-secondary">
            Você entra automaticamente como &quot;Eu&quot;. Toque no ícone colorido para trocar a cor de cada pessoa.
          </Text>

          <View className="gap-3">
            <View className="rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
              <View className="mb-3 flex-row items-center justify-between">
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() =>
                    setExpandedColorMemberId((prev) =>
                      prev === '__owner__' ? null : '__owner__'
                    )
                  }
                  className="flex-row items-center gap-3">
                  <View
                    className="h-10 w-10 items-center justify-center rounded-xl"
                    style={{ backgroundColor: ownerColor + '20' }}>
                    <Feather name="user-check" size={18} color={ownerColor} />
                  </View>
                  <View>
                    <Text className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
                      {ownerAlias.trim() ? `${ownerAlias.trim()} (Eu)` : 'Eu (Você)'}
                    </Text>
                    <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                      Toque para alterar sua cor
                    </Text>
                  </View>
                </TouchableOpacity>

                <View
                  className="rounded-full px-2.5 py-1"
                  style={{ backgroundColor: ownerColor + '20' }}>
                  <Text className="text-xs font-bold" style={{ color: ownerColor }}>
                    {(previewSplits['__owner__'] ?? 50).toFixed(2).replace('.', ',')}%
                  </Text>
                </View>
              </View>

              <View className="h-[46px] justify-center rounded-xl border border-light-border-color bg-light-icon-background px-3.5 dark:border-dark-border-color dark:bg-dark-icon-background">
                <RNTextInput
                  value={ownerAlias}
                  onChangeText={setOwnerAlias}
                  placeholder="Seu nome real / Alias (opcional, para tela e Excel)"
                  placeholderTextColor={colors.textSecondary}
                  className="text-sm text-light-text-primary dark:text-dark-text-primary"
                />
              </View>

              {expandedColorMemberId === '__owner__' && (
                <View className="mt-3">
                  <ColorPickerCarousel
                    selectedColor={ownerColor}
                    onSelectColor={setOwnerColor}
                    colors={colors}
                  />
                </View>
              )}
            </View>

            {otherMembers.map((draft, idx) => {
              const isDraftEmptyError = hasMembersError && !draft.name.trim();
              const isColorOpen = expandedColorMemberId === draft.tempId;

              return (
                <View
                  key={draft.tempId}
                  className={
                    isDraftEmptyError
                      ? 'rounded-2xl border border-light-expense-color bg-light-card-background p-4 dark:border-dark-expense-color dark:bg-dark-card-background'
                      : 'rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background'
                  }>
                  <View className="mb-3 flex-row items-center justify-between">
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() =>
                        setExpandedColorMemberId((prev) =>
                          prev === draft.tempId ? null : draft.tempId
                        )
                      }
                      className="flex-1 flex-row items-center gap-3">
                      <View
                        className="h-10 w-10 items-center justify-center rounded-xl"
                        style={{ backgroundColor: draft.color + '20' }}>
                        <Feather name="user" size={18} color={draft.color} />
                      </View>
                      <View className="flex-1">
                        <Text
                          className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary"
                          numberOfLines={1}>
                          {draft.name.trim() || `Participante ${idx + 2}`}
                        </Text>
                        <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                          Toque para alterar a cor
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <View className="flex-row items-center gap-2">
                      <View
                        className="rounded-full px-2.5 py-1"
                        style={{ backgroundColor: draft.color + '20' }}>
                        <Text className="text-xs font-bold" style={{ color: draft.color }}>
                          {(previewSplits[draft.tempId] ?? 0).toFixed(2).replace('.', ',')}%
                        </Text>
                      </View>
                      {otherMembers.length > 1 && (
                        <TouchableOpacity
                          onPress={() => handleRemoveParticipantDraft(draft.tempId)}
                          className="h-8 w-8 items-center justify-center rounded-lg bg-light-expense-color/15 dark:bg-dark-expense-color/15">
                          <Feather name="trash-2" size={14} color={colors.expenseColor} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  <View
                    className={
                      isDraftEmptyError
                        ? 'h-[46px] justify-center rounded-xl border border-light-expense-color bg-light-icon-background px-3.5 dark:border-dark-expense-color dark:bg-dark-icon-background'
                        : 'h-[46px] justify-center rounded-xl border border-light-border-color bg-light-icon-background px-3.5 dark:border-dark-border-color dark:bg-dark-icon-background'
                    }>
                    <RNTextInput
                      value={draft.name}
                      onChangeText={(txt) => handleUpdateDraft(draft.tempId, { name: txt })}
                      placeholder="Nome do participante"
                      placeholderTextColor={colors.textSecondary}
                      className="text-sm text-light-text-primary dark:text-dark-text-primary"
                    />
                  </View>

                  {isColorOpen && (
                    <View className="mt-3">
                      <ColorPickerCarousel
                        selectedColor={draft.color}
                        onSelectColor={(c) => handleUpdateDraft(draft.tempId, { color: c })}
                        colors={colors}
                      />
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          {hasMembersError && (
            <Text className="mt-1.5 text-xs font-medium text-light-expense-color dark:text-dark-expense-color">
              Informe o nome de ao menos mais uma pessoa no grupo
            </Text>
          )}

          <TouchableOpacity
            onPress={handleAddParticipantDraft}
            activeOpacity={0.8}
            className="mt-3 flex-row items-center justify-center gap-2 rounded-2xl border border-light-border-color bg-light-card-background py-3.5 dark:border-dark-border-color dark:bg-dark-card-background">
            <Feather name="user-plus" size={16} color={colors.primaryGold} />
            <Text className="text-sm font-semibold text-light-primary-gold dark:text-dark-primary-gold">
              Adicionar outra pessoa
            </Text>
          </TouchableOpacity>
        </View>

        <View className="mb-6">
          <Text className="mb-3 text-base font-semibold text-light-text-primary dark:text-dark-text-primary">
            Categoria padrão{' '}
            <Text className="font-normal text-light-text-secondary dark:text-dark-text-secondary">
              (opcional)
            </Text>
          </Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              setSelectionCallback<Category>('category', (cat) => {
                setSelectedCategory(cat);
              });
              router.push({
                pathname: '/(stack)/categorySelect',
                params: {
                  transactionType: TransactionTypeEnum.Expense,
                  selectedId: selectedCategory?.id ?? '',
                },
              });
            }}
            className="flex-row items-center justify-between rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
            {selectedCategory ? (
              <View className="flex-row items-center gap-3">
                <View
                  className="h-10 w-10 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: (selectedCategory.color ?? colors.primaryGold) + '20',
                  }}>
                  <Feather
                    name={
                      (selectedCategory.icon ??
                        'tag') as React.ComponentProps<typeof Feather>['name']
                    }
                    size={20}
                    color={selectedCategory.color ?? colors.primaryGold}
                  />
                </View>
                <Text className="text-base font-medium text-light-text-primary dark:text-dark-text-primary">
                  {selectedCategory.name}
                </Text>
              </View>
            ) : (
              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-lg bg-light-icon-background dark:bg-dark-icon-background">
                  <Feather name="tag" size={20} color={colors.textSecondary} />
                </View>
                <Text className="text-base text-light-text-secondary dark:text-dark-text-secondary">
                  Selecionar categoria
                </Text>
              </View>
            )}
            <Feather name="chevron-right" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
          {selectedCategory && (
            <TouchableOpacity
              className="mt-2 flex-row items-center gap-2 px-1"
              activeOpacity={0.7}
              onPress={() => setSelectedCategory(null)}>
              <Feather name="x-circle" size={14} color={colors.textSecondary} />
              <Text className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                Remover categoria
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View className="mb-6">
          <Text className="mb-3 text-base font-semibold text-light-text-primary dark:text-dark-text-primary">
            Conta padrão{' '}
            <Text className="font-normal text-light-text-secondary dark:text-dark-text-secondary">
              (opcional)
            </Text>
          </Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              setSelectionCallback<Account>('cardAccount', (acc) => {
                setSelectedAccount(acc);
              });
              router.push({
                pathname: '/(stack)/accountSelect',
                params: { selectedId: selectedAccount?.id ?? '' },
              });
            }}
            className="flex-row items-center justify-between rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
            {selectedAccount ? (
              <View className="flex-row items-center gap-3">
                <View
                  className="h-10 w-10 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: (selectedAccount.color ?? colors.primaryGold) + '20',
                  }}>
                  <EntityIcon
                    icon={selectedAccount.icon}
                    size={22}
                    color={selectedAccount.color ?? colors.primaryGold}
                  />
                </View>
                <View>
                  <Text className="text-base font-medium text-light-text-primary dark:text-dark-text-primary">
                    {selectedAccount.name}
                  </Text>
                  <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                    {ACCOUNT_TYPE_LABELS[selectedAccount.type as AccountTypeEnum]}
                  </Text>
                </View>
              </View>
            ) : (
              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-lg bg-light-icon-background dark:bg-dark-icon-background">
                  <Feather name="credit-card" size={20} color={colors.textSecondary} />
                </View>
                <Text className="text-base text-light-text-secondary dark:text-dark-text-secondary">
                  Selecionar conta
                </Text>
              </View>
            )}
            <Feather name="chevron-right" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
          {selectedAccount && (
            <TouchableOpacity
              className="mt-2 flex-row items-center gap-2 px-1"
              activeOpacity={0.7}
              onPress={() => setSelectedAccount(null)}>
              <Feather name="x-circle" size={14} color={colors.textSecondary} />
              <Text className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                Remover conta
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View className="mb-6">
          <Text className="mb-3 text-base font-semibold text-light-text-primary dark:text-dark-text-primary">
            Cor
          </Text>
          <ColorPickerCarousel
            selectedColor={selectedColor}
            onSelectColor={setSelectedColor}
            colors={colors}
          />
        </View>

        <View className="mb-8">
          <Text className="mb-3 text-base font-semibold text-light-text-primary dark:text-dark-text-primary">
            Ícone
          </Text>
          <IconPickerGrid
            selectedIcon={selectedIcon}
            onSelectIcon={setSelectedIcon}
            selectedColor={selectedColor}
            colors={colors}
            containerPadding={72}
          />
        </View>

        <AppButton
          label="Criar Grupo"
          loadingLabel="Criando..."
          loading={submitting}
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
