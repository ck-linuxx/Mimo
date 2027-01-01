import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, TextInput as RNTextInput, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { and, eq } from 'drizzle-orm';
import { db } from 'db/client';
import { accounts, categories, sharedGroupMembers, sharedGroups } from 'db/schema';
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
import { setSelectionCallback } from 'utils/selectionStore';
import { ACCOUNT_TYPE_LABELS } from 'utils/transactionLabels';
import { AccountTypeEnum, TransactionTypeEnum, type Account, type Category } from 'types';
import { updateSharedGroupMeta } from 'services/sharedGroups/sharedGroupService';

/**
 * Stack screen for editing an existing shared group's metadata and the owner's alias/color.
 */
export default function SharedGroupEditScreen() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { formMaxWidth } = useBreakpoint();
  const { alertConfig, visible, hideAlert, showError, showSuccess } = useCustomAlert();

  const initialData = useMemo(() => {
    if (!id) {
      return {
        name: '',
        description: '',
        color: PRESET_COLORS[0],
        icon: 'home',
        category: null as Category | null,
        account: null as Account | null,
        ownerAlias: '',
        ownerColor: PRESET_COLORS[2],
      };
    }
    const group = db.select().from(sharedGroups).where(eq(sharedGroups.id, id)).get();
    const category = group?.categoryId
      ? (db.select().from(categories).where(eq(categories.id, group.categoryId)).get() ?? null)
      : null;
    const account = group?.accountId
      ? (db.select().from(accounts).where(eq(accounts.id, group.accountId)).get() ?? null)
      : null;
    const owner = db
      .select()
      .from(sharedGroupMembers)
      .where(and(eq(sharedGroupMembers.groupId, id), eq(sharedGroupMembers.isOwner, true)))
      .get();

    return {
      name: group?.name ?? '',
      description: group?.description ?? '',
      color: group?.color ?? PRESET_COLORS[0],
      icon: group?.icon ?? 'home',
      category,
      account,
      ownerAlias: owner?.alias ?? '',
      ownerColor: owner?.color ?? PRESET_COLORS[2],
    };
  }, [id]);

  const [name, setName] = useState(initialData.name);
  const [description, setDescription] = useState(initialData.description);
  const [selectedColor, setSelectedColor] = useState<string>(initialData.color);
  const [selectedIcon, setSelectedIcon] = useState<string>(initialData.icon);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(initialData.category);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(initialData.account);
  const [ownerAlias, setOwnerAlias] = useState(initialData.ownerAlias);
  const [ownerColor, setOwnerColor] = useState<string>(initialData.ownerColor);
  const [showOwnerColorPicker, setShowOwnerColorPicker] = useState(false);
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [saving, setSaving] = useState(false);

  const hasNameError = attemptedSubmit && name.trim().length === 0;

  const handleSave = useCallback(() => {
    if (!id) return;
    setAttemptedSubmit(true);
    if (!name.trim()) {
      showError('Nome obrigatório', 'Informe o nome do grupo compartilhado.');
      return;
    }

    setSaving(true);
    try {
      updateSharedGroupMeta({
        groupId: id,
        name: name.trim(),
        description,
        icon: selectedIcon,
        color: selectedColor,
        categoryId: selectedCategory?.id ?? null,
        accountId: selectedAccount?.id ?? null,
        ownerAlias: ownerAlias.trim() || null,
        ownerColor,
      });

      showSuccess('Grupo atualizado!', undefined, 1500);
      setTimeout(() => router.back(), 1550);
    } catch (e) {
      showError('Erro ao salvar', e instanceof Error ? e.message : 'Erro inesperado');
    } finally {
      setSaving(false);
    }
  }, [
    id,
    name,
    description,
    selectedIcon,
    selectedColor,
    selectedCategory,
    selectedAccount,
    ownerAlias,
    ownerColor,
    router,
    showError,
    showSuccess,
  ]);

  return (
    <ScreenWrapper maxWidth={formMaxWidth ?? 640}>
      <ScreenHeader title="Editar Grupo" onBack={() => router.back()} />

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
              placeholder="Observações do grupo..."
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
          <Text className="mb-3 text-base font-semibold text-light-text-primary dark:text-dark-text-primary">
            Seu perfil no grupo
          </Text>
          <View className="rounded-2xl border border-light-border-color bg-light-card-background p-4 dark:border-dark-border-color dark:bg-dark-card-background">
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setShowOwnerColorPicker((p) => !p)}
              className="mb-3 flex-row items-center gap-3">
              <View
                className="h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: ownerColor + '20' }}>
                <Feather name="user-check" size={18} color={ownerColor} />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
                  {ownerAlias.trim() ? `${ownerAlias.trim()} (Eu)` : 'Eu (Você)'}
                </Text>
                <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                  Toque para alterar sua cor individual
                </Text>
              </View>
            </TouchableOpacity>

            <View className="h-[46px] justify-center rounded-xl border border-light-border-color bg-light-icon-background px-3.5 dark:border-dark-border-color dark:bg-dark-icon-background">
              <RNTextInput
                value={ownerAlias}
                onChangeText={setOwnerAlias}
                placeholder="Seu nome real / Alias (para tela e Excel)"
                placeholderTextColor={colors.textSecondary}
                className="text-sm text-light-text-primary dark:text-dark-text-primary"
              />
            </View>

            {showOwnerColorPicker && (
              <View className="mt-3">
                <ColorPickerCarousel
                  selectedColor={ownerColor}
                  onSelectColor={setOwnerColor}
                  colors={colors}
                />
              </View>
            )}
          </View>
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
                      (selectedCategory.icon ?? 'tag') as React.ComponentProps<
                        typeof Feather
                      >['name']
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
          label="Salvar Alterações"
          loadingLabel="Salvando..."
          loading={saving}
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
