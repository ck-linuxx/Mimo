import React from 'react';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { FormField } from 'components/form/FormField';
import { SelectorField } from 'components/form/SelectorField';
import { EntityIcon } from 'components/bank/BankLogo';
import { setSelectionCallback } from 'utils/selectionStore';
import { ACCOUNT_TYPE_LABELS } from 'utils/transactionLabels';
import { AccountTypeEnum, TransactionTypeEnum, type Account, type Category } from 'types';

interface GroupDefaultsFieldsProps {
  category: Category | null;
  account: Account | null;
  onChangeCategory: (category: Category | null) => void;
  onChangeAccount: (account: Account | null) => void;
}

/**
 * Seções "Categoria padrão" e "Conta padrão" (opcionais) do grupo compartilhado.
 * Navega para `categorySelect` / `accountSelect` via `selectionStore`.
 */
export function GroupDefaultsFields({
  category,
  account,
  onChangeCategory,
  onChangeAccount,
}: GroupDefaultsFieldsProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();

  return (
    <>
      <FormField label="Categoria padrão" optional>
        <SelectorField
          placeholder="Selecionar categoria"
          placeholderIcon="tag"
          selectedLabel={category?.name}
          selectedColor={category?.color}
          selectedIcon={
            category ? (
              <Feather
                name={(category.icon ?? 'tag') as React.ComponentProps<typeof Feather>['name']}
                size={20}
                color={category.color ?? colors.primaryGold}
              />
            ) : undefined
          }
          clearLabel="Remover categoria"
          onClear={() => onChangeCategory(null)}
          onPress={() => {
            setSelectionCallback<Category>('category', onChangeCategory);
            router.push({
              pathname: '/(stack)/categorySelect',
              params: {
                transactionType: TransactionTypeEnum.Expense,
                selectedId: category?.id ?? '',
              },
            });
          }}
        />
      </FormField>

      <FormField label="Conta padrão" optional>
        <SelectorField
          placeholder="Selecionar conta"
          placeholderIcon="credit-card"
          selectedLabel={account?.name}
          selectedSubLabel={account ? ACCOUNT_TYPE_LABELS[account.type as AccountTypeEnum] : undefined}
          selectedColor={account?.color}
          selectedIcon={
            account ? (
              <EntityIcon
                icon={account.icon}
                size={22}
                color={account.color ?? colors.primaryGold}
              />
            ) : undefined
          }
          clearLabel="Remover conta"
          onClear={() => onChangeAccount(null)}
          onPress={() => {
            setSelectionCallback<Account>('cardAccount', onChangeAccount);
            router.push({
              pathname: '/(stack)/accountSelect',
              params: { selectedId: account?.id ?? '' },
            });
          }}
        />
      </FormField>
    </>
  );
}
