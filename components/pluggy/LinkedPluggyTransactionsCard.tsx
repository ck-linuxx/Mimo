import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { TransactionTypeEnum } from 'types';
import { formatCurrency } from 'utils/formatCurrency';
import { PaginatedList } from 'components/PaginatedList';
import type { PluggyTransaction } from 'db/schema';

interface LinkedPluggyTransactionsCardProps {
  items: PluggyTransaction[];
  paginatedItems: PluggyTransaction[];
  totalAmount: number;
  isIncome: boolean;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  categoryIcon?: string | null;
  categoryColor?: string | null;
  categoryName?: string | null;
}

/**
 * Displays the paginated list of bank (Pluggy) transactions linked to a local transaction.
 */
export function LinkedPluggyTransactionsCard({
  items,
  paginatedItems,
  totalAmount,
  isIncome,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  categoryIcon,
  categoryColor,
  categoryName,
}: LinkedPluggyTransactionsCardProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const catColor = categoryColor ?? colors.primaryGold;
  const catIcon = (categoryIcon ?? 'tag') as React.ComponentProps<typeof Feather>['name'];

  return (
    <View className="overflow-hidden rounded-2xl border border-light-border-color bg-light-card-background dark:border-dark-border-color dark:bg-dark-card-background">
      <View className="flex-row items-center justify-between border-b border-light-border-color bg-light-background/80 px-4 py-3 dark:border-dark-border-color dark:bg-dark-background/80">
        <Text className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
          Transações Vinculadas
        </Text>
        <View className="items-end">
          <Text
            className={
              isIncome
                ? 'text-base font-bold text-light-income-color dark:text-dark-income-color'
                : 'text-base font-bold text-light-expense-color dark:text-dark-expense-color'
            }>
            {isIncome ? '+' : '-'}
            {formatCurrency(totalAmount)}
          </Text>
          <Text className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
            Valor total
          </Text>
        </View>
      </View>

      <PaginatedList
        data={paginatedItems}
        totalCount={items.length}
        page={page}
        pageSize={pageSize}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        pageSizeOptions={[3, 5, 10]}
        estimatedItemHeight={74}
        renderItem={(linkedItem) => {
          const itemIsIncome = linkedItem.type === TransactionTypeEnum.Income;
          const itemIsPaid = linkedItem.externalStatus !== 'PENDING';
          const itemDateStr = new Date(linkedItem.date).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
          });

          return (
            <View
              key={linkedItem.id}
              className="flex-row items-center justify-between bg-light-card-background px-4 py-3.5 dark:bg-dark-card-background">
              <View className="flex-1 flex-row items-center gap-3">
                <View
                  className="h-12 w-12 items-center justify-center rounded-xl"
                  style={{ backgroundColor: catColor + '20' }}>
                  <Feather name={catIcon} size={20} color={catColor} />
                </View>

                <View className="mr-2 flex-1">
                  <Text
                    className="text-[15px] font-semibold text-light-text-primary dark:text-dark-text-primary"
                    numberOfLines={2}>
                    {linkedItem.description}
                  </Text>
                  <Text
                    className="mt-0.5 text-[13px] text-light-text-secondary dark:text-dark-text-secondary"
                    numberOfLines={1}>
                    {linkedItem.category ?? categoryName ?? 'Banco'} · {itemDateStr}
                  </Text>
                </View>
              </View>

              <View className="items-end gap-1.5">
                <Text
                  className={
                    itemIsIncome
                      ? 'text-[15px] font-bold text-light-income-color dark:text-dark-income-color'
                      : 'text-[15px] font-bold text-light-expense-color dark:text-dark-expense-color'
                  }>
                  {itemIsIncome ? '+' : '-'}
                  {formatCurrency(linkedItem.amount)}
                </Text>
                <View
                  className={
                    itemIsPaid
                      ? 'rounded-full bg-light-income-color px-2.5 py-1 dark:bg-dark-income-color'
                      : 'rounded-full bg-light-expense-color px-2.5 py-1 dark:bg-dark-expense-color'
                  }>
                  <Text className="text-[11px] font-semibold text-white">
                    {itemIsPaid ? 'Pago' : 'Pendente'}
                  </Text>
                </View>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}
