import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { db } from 'db/client';
import { useForm } from '@tanstack/react-form';
import { z } from 'zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { asc, eq } from 'drizzle-orm';
import {
  transactions,
  transactionGroups,
  financialGoals,
  sharedGroups,
  sharedGroupMembers,
} from 'db/schema';
import { generateId } from 'utils/generateId';
import { ScreenWrapper, useTabBarPadding } from 'components/ScreenWrapper';
import { ScreenHeader } from 'components/ScreenHeader';
import { useBreakpoint } from 'hooks/useBreakpoint';
import {
  TransactionTypeEnum,
  TransactionStatusEnum,
  GroupTypeEnum,
  FrequencyEnum,
  AccountTypeEnum,
} from 'types';
import type {
  Category,
  Account,
  Card,
  FinancialGoal,
  SharedGroup,
  SharedGroupMember,
} from 'types';
import { DatePicker } from 'components/DatePicker';
import { darkColors, lightColors } from 'themes/colors';
import { useTheme } from 'themes';
import { useCustomAlert } from 'hooks/useCustomAlert';
import { CustomAlert } from 'components/CustomAlert';
import { addByFrequency } from 'utils/frequency';
import { setSelectionCallback } from 'utils/selectionStore';
import {
  type PaymentType,
  ACCOUNT_TYPE_LABELS,
  FREQUENCY_OPTIONS,
  PAYMENT_TYPE_OPTIONS,
} from 'utils/transactionLabels';
import { computeCardDueDate } from 'utils/cardDueDate';
import { EntityIcon } from 'components/bank/BankLogo';
import { syncConsolidatedTransactionsForGroup } from 'services/sharedGroups/sharedGroupService';
import {
  getMemberDisplayName,
  isMemberActiveAt,
} from 'utils/sharedGroups/sharedCalculations';

interface FormValues {
  type: TransactionTypeEnum;
  amount: number;
  description: string;
  date: Date;
  categoryId: string;
  accountId: string;
  cardId: string;
  goalId: string;
  goalWithdraw: boolean;
  isShared: boolean;
  sharedGroupId: string;
  sharedMemberId: string;
  paymentType: PaymentType;
  installments: number;
  frequency: FrequencyEnum | '';
  status: TransactionStatusEnum;
  isInstallmentValue: boolean;
  isSubscription: boolean;
}

const formSchema = z
  .object({
    type: z.enum(TransactionTypeEnum),
    amount: z.number().min(0.01, 'Informe o valor'),
    description: z.string().min(1, 'Informe o nome da transação'),
    date: z.date(),
    categoryId: z.string().min(1, 'Selecione uma categoria'),
    accountId: z.string(),
    cardId: z.string(),
    goalId: z.string(),
    goalWithdraw: z.boolean(),
    isShared: z.boolean(),
    sharedGroupId: z.string(),
    sharedMemberId: z.string(),
    paymentType: z.union([z.literal('single'), z.enum(GroupTypeEnum)]),
    installments: z.number(),
    frequency: z.union([z.enum(FrequencyEnum), z.literal('')]),
    status: z.enum(TransactionStatusEnum),
    isInstallmentValue: z.boolean(),
    isSubscription: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.paymentType === GroupTypeEnum.Installment && data.installments < 2) {
      ctx.addIssue({
        code: 'custom',
        message: 'Mínimo de 2 parcelas',
        path: ['installments'],
      });
    }
    if (data.paymentType === GroupTypeEnum.Recurring && !data.frequency) {
      ctx.addIssue({
        code: 'custom',
        message: 'Selecione a frequência',
        path: ['frequency'],
      });
    }
    if (data.isShared && !data.sharedGroupId) {
      ctx.addIssue({
        code: 'custom',
        message: 'Selecione o grupo compartilhado',
        path: ['sharedGroupId'],
      });
    }
    if (data.isShared && !data.sharedMemberId) {
      ctx.addIssue({
        code: 'custom',
        message: 'Selecione a pessoa que está com esta transação na conta',
        path: ['sharedMemberId'],
      });
    }
  });

const defaultValues: FormValues = {
  type: TransactionTypeEnum.Expense,
  amount: 0,
  description: '',
  date: new Date(),
  categoryId: '',
  accountId: '',
  cardId: '',
  goalId: '',
  goalWithdraw: false,
  isShared: false,
  sharedGroupId: '',
  sharedMemberId: '',
  paymentType: 'single',
  installments: 2,
  frequency: '',
  status: TransactionStatusEnum.Pending,
  isInstallmentValue: false,
  isSubscription: false,
};

export interface AddTransactionFormProps {
  stackSharedGroupId?: string;
}

export function AddTransactionForm({ stackSharedGroupId }: AddTransactionFormProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const { alertConfig, visible, hideAlert, showSuccess, showError, showWarning } = useCustomAlert();
  const router = useRouter();
  const params = useLocalSearchParams<{ sharedGroupId?: string }>();
  const effectiveSharedGroupId = stackSharedGroupId ?? params.sharedGroupId;
  const isStackMode = Boolean(stackSharedGroupId);
  const { formMaxWidth, isNotebookMode } = useBreakpoint();
  const tabBarPadding = useTabBarPadding();

  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<FinancialGoal | null>(null);
  const [selectedSharedGroup, setSelectedSharedGroup] = useState<SharedGroup | null>(null);
  const [groupMembers, setGroupMembers] = useState<SharedGroupMember[]>([]);
  const [showWithdrawTip, setShowWithdrawTip] = useState(false);

  const [amountDisplay, setAmountDisplay] = useState('');
  const [installmentsDisplay, setInstallmentsDisplay] = useState('2');

  const form = useForm({
    defaultValues,
    onSubmit: async ({ value }) => {
      const validation = formSchema.safeParse(value);
      if (!validation.success) {
        const firstIssue = validation.error.issues[0];
        showWarning('Dados inválidos', firstIssue.message);
        return;
      }

      if (!value.isShared && !value.accountId && !value.cardId) {
        showWarning(
          'Selecione um método de pagamento',
          value.type === TransactionTypeEnum.Income
            ? 'Selecione uma conta bancária para registrar a receita.'
            : 'Selecione uma conta ou cartão para registrar a despesa.',
        );
        return;
      }

      if (value.isShared && value.sharedMemberId) {
        const chosenMember = groupMembers.find((m) => m.id === value.sharedMemberId);
        if (!chosenMember || !isMemberActiveAt(chosenMember, value.date.getTime())) {
          showError(
            'Participante arquivado nesta data',
            'Selecione uma pessoa ativa na data da transação para que a conta seja contabilizada no grupo.',
          );
          return;
        }
      }

      try {
        const now = Date.now();
        const paidAt = value.status === TransactionStatusEnum.Paid ? now : null;
        const goalSign = value.goalWithdraw ? -1 : 1;
        const resolvedSharedGroupId = value.isShared ? (value.sharedGroupId || null) : null;
        const resolvedSharedMemberId = value.isShared ? (value.sharedMemberId || null) : null;

        if (value.paymentType === 'single') {
          const dueDate = selectedCard
            ? computeCardDueDate(value.date, selectedCard.closingDay)
            : value.date.getTime();

          await db.insert(transactions).values({
            id: generateId(),
            description: value.description,
            amount: value.amount,
            type: value.type,
            date: value.date.getTime(),
            dueDate,
            status: value.status,
            paidAt,
            categoryId: value.categoryId || null,
            accountId: value.accountId || null,
            cardId: value.cardId || null,
            goalId: value.goalId || null,
            goalWithdraw: !!value.goalId && value.goalWithdraw,
            sharedGroupId: resolvedSharedGroupId,
            sharedMemberId: resolvedSharedMemberId,
            isSubscription: value.isSubscription,
            createdAt: now,
            updatedAt: now,
          });

          if (value.status === TransactionStatusEnum.Paid && value.goalId) {
            const goal = db.select({ currentAmount: financialGoals.currentAmount })
              .from(financialGoals).where(eq(financialGoals.id, value.goalId)).get();
            if (goal) {
              db.update(financialGoals)
                .set({ currentAmount: Math.max(0, goal.currentAmount + goalSign * value.amount), updatedAt: now })
                .where(eq(financialGoals.id, value.goalId))
                .run();
            }
          }
        } else if (value.paymentType === GroupTypeEnum.Installment) {
          const groupId = generateId();
          const totalAmount = value.isInstallmentValue
            ? value.amount * value.installments
            : value.amount;
          const installmentAmount = value.isInstallmentValue
            ? value.amount
            : value.amount / value.installments;

          db.transaction((tx) => {
            tx.insert(transactionGroups).values({
              id: groupId,
              type: GroupTypeEnum.Installment,
              description: value.description,
              amount: totalAmount,
              transactionType: value.type,
              categoryId: value.categoryId || null,
              accountId: value.accountId || null,
              cardId: value.cardId || null,
              goalId: value.goalId || null,
              sharedGroupId: resolvedSharedGroupId,
              sharedMemberId: resolvedSharedMemberId,
              totalInstallments: value.installments,
              startDate: value.date.getTime(),
              createdAt: now,
            }).run();

            for (let i = 1; i <= value.installments; i++) {
              const installDate = new Date(value.date);
              installDate.setMonth(installDate.getMonth() + (i - 1));
              const installDueDate = selectedCard
                ? computeCardDueDate(installDate, selectedCard.closingDay)
                : installDate.getTime();
              tx.insert(transactions).values({
                id: generateId(),
                description: value.description,
                amount: installmentAmount,
                type: value.type,
                date: installDate.getTime(),
                dueDate: installDueDate,
                status: i === 1 ? value.status : TransactionStatusEnum.Pending,
                paidAt: i === 1 ? paidAt : null,
                categoryId: value.categoryId || null,
                accountId: value.accountId || null,
                cardId: value.cardId || null,
                goalId: value.goalId || null,
                goalWithdraw: !!value.goalId && value.goalWithdraw,
                sharedGroupId: resolvedSharedGroupId,
                sharedMemberId: resolvedSharedMemberId,
                transactionGroupId: groupId,
                installmentNumber: i,
                isSubscription: value.isSubscription,
                createdAt: now,
                updatedAt: now,
              }).run();
            }

            if (value.status === TransactionStatusEnum.Paid && value.goalId) {
              const goal = tx.select({ currentAmount: financialGoals.currentAmount })
                .from(financialGoals).where(eq(financialGoals.id, value.goalId)).get();
              if (goal) {
                tx.update(financialGoals)
                  .set({ currentAmount: Math.max(0, goal.currentAmount + goalSign * installmentAmount), updatedAt: now })
                  .where(eq(financialGoals.id, value.goalId))
                  .run();
              }
            }
          });
        } else if (value.paymentType === GroupTypeEnum.Recurring) {
          const groupId = generateId();

          db.transaction((tx) => {
            tx.insert(transactionGroups).values({
              id: groupId,
              type: GroupTypeEnum.Recurring,
              description: value.description,
              amount: value.amount,
              transactionType: value.type,
              categoryId: value.categoryId || null,
              accountId: value.accountId || null,
              cardId: value.cardId || null,
              goalId: value.goalId || null,
              sharedGroupId: resolvedSharedGroupId,
              sharedMemberId: resolvedSharedMemberId,
              frequency: value.frequency as FrequencyEnum,
              startDate: value.date.getTime(),
              createdAt: now,
            }).run();

            for (let i = 0; i < 12; i++) {
              const recurringDate = addByFrequency(value.date, value.frequency as FrequencyEnum, i);
              const recurringDueDate = selectedCard
                ? computeCardDueDate(recurringDate, selectedCard.closingDay)
                : recurringDate.getTime();
              tx.insert(transactions).values({
                id: generateId(),
                description: value.description,
                amount: value.amount,
                type: value.type,
                date: recurringDate.getTime(),
                dueDate: recurringDueDate,
                status: i === 0 ? value.status : TransactionStatusEnum.Pending,
                paidAt: i === 0 ? paidAt : null,
                categoryId: value.categoryId || null,
                accountId: value.accountId || null,
                cardId: value.cardId || null,
                goalId: value.goalId || null,
                goalWithdraw: !!value.goalId && value.goalWithdraw,
                sharedGroupId: resolvedSharedGroupId,
                sharedMemberId: resolvedSharedMemberId,
                transactionGroupId: groupId,
                isSubscription: value.isSubscription,
                createdAt: now,
                updatedAt: now,
              }).run();
            }

            if (value.status === TransactionStatusEnum.Paid && value.goalId) {
              const goal = tx.select({ currentAmount: financialGoals.currentAmount })
                .from(financialGoals).where(eq(financialGoals.id, value.goalId)).get();
              if (goal) {
                tx.update(financialGoals)
                  .set({ currentAmount: Math.max(0, goal.currentAmount + goalSign * value.amount), updatedAt: now })
                  .where(eq(financialGoals.id, value.goalId))
                  .run();
              }
            }
          });
        }

        if (resolvedSharedGroupId) {
          syncConsolidatedTransactionsForGroup(resolvedSharedGroupId);
        }

        if (isStackMode) {
          showSuccess('Transação criada com sucesso!', undefined, 1200);
          setTimeout(() => {
            router.back();
          }, 1250);
          return;
        }

        showSuccess('Transação criada com sucesso!');
        form.reset();
        setAmountDisplay('');
        setInstallmentsDisplay('2');
        setSelectedCategory(null);
        setSelectedAccount(null);
        setSelectedCard(null);
        setSelectedGoal(null);
        setSelectedSharedGroup(null);
        setGroupMembers([]);
        setInstallmentsDisplay('2');
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Erro inesperado';
        showError('Erro ao criar transação', message);
      }
    },
  });

  const handleAmountChange = useCallback(
    (text: string, handleChange: (v: number) => void) => {
      const digits = text.replace(/\D/g, '');
      if (!digits) {
        setAmountDisplay('');
        handleChange(0);
        return;
      }
      const numeric = parseFloat(digits) / 100;
      setAmountDisplay(
        numeric.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      );
      handleChange(numeric);
    },
    [],
  );

  const handleInstallmentsChange = useCallback(
    (text: string, handleChange: (v: number) => void) => {
      const digits = text.replace(/\D/g, '').slice(0, 3);
      setInstallmentsDisplay(digits);
      const num = parseInt(digits, 10);
      handleChange(isNaN(num) ? 0 : num);
    },
    [],
  );

  const applySharedGroupSelection = useCallback(
    (group: SharedGroup) => {
      setSelectedSharedGroup(group);
      form.setFieldValue('sharedGroupId', group.id);
      const members = db
        .select()
        .from(sharedGroupMembers)
        .where(eq(sharedGroupMembers.groupId, group.id))
        .orderBy(asc(sharedGroupMembers.createdAt))
        .all();
      setGroupMembers(members);
      const currentTxDate = form.getFieldValue('date')?.getTime() ?? Date.now();
      const activeList = members.filter((m) => isMemberActiveAt(m, currentTxDate));
      const defaultMember = activeList.find((m) => m.isOwner) ?? activeList[0] ?? members[0];
      form.setFieldValue('sharedMemberId', defaultMember?.id ?? '');
    },
    [form],
  );

  const handleTransactionDateChange = useCallback(
    (nextDate: Date, fieldChange: (d: Date) => void) => {
      fieldChange(nextDate);
      const currentMemberId = form.getFieldValue('sharedMemberId');
      if (currentMemberId && groupMembers.length > 0) {
        const selectedMember = groupMembers.find((m) => m.id === currentMemberId);
        if (selectedMember && !isMemberActiveAt(selectedMember, nextDate.getTime())) {
          const activeAtDate = groupMembers.filter((m) =>
            isMemberActiveAt(m, nextDate.getTime()),
          );
          const fallback = activeAtDate.find((m) => m.isOwner) ?? activeAtDate[0];
          form.setFieldValue('sharedMemberId', fallback?.id ?? '');
        }
      }
    },
    [form, groupMembers],
  );

  useEffect(() => {
    if (!effectiveSharedGroupId) return;
    const found = db
      .select()
      .from(sharedGroups)
      .where(eq(sharedGroups.id, effectiveSharedGroupId))
      .get();
    if (found) {
      form.setFieldValue('isShared', true);
      applySharedGroupSelection(found);
    }
  }, [effectiveSharedGroupId, applySharedGroupSelection, form]);

  return (
    <ScreenWrapper
      style={{ backgroundColor: colors.background }}
      maxWidth={isNotebookMode ? 880 : formMaxWidth ?? 640}
    >
      {isStackMode ? (
        <ScreenHeader title="Adicionar Transação" onBack={() => router.back()} />
      ) : (
        <View className="px-6 pt-4 pb-2">
          <Text className="text-2xl font-bold text-center" style={{ color: colors.textPrimary }}>
            Adicionar Transação
          </Text>
        </View>
      )}

      <ScrollView
        className={isStackMode ? 'flex-1 px-5' : 'flex-1 px-6'}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: !isStackMode && isNotebookMode ? 24 : 0,
          paddingBottom: isStackMode ? 40 : tabBarPadding + 16,
          gap: 24,
        }}
      >
        <form.Field name="type">
          {(field) => (
            <View
              className="flex-row rounded-2xl p-1 mt-4"
              style={{ backgroundColor: colors.cardBackground }}
            >
              <TouchableOpacity
                className="flex-1 py-3 rounded-xl items-center"
                style={{
                  backgroundColor:
                    field.state.value === TransactionTypeEnum.Expense
                      ? colors.expenseColor
                      : 'transparent',
                }}
                onPress={() => {
                  field.handleChange(TransactionTypeEnum.Expense);
                  form.setFieldValue('cardId', '');
                  form.setFieldValue('categoryId', '');
                  setSelectedCategory(null);
                  setSelectedCard(null);
                }}
              >
                <Text
                  className="font-semibold text-base"
                  style={{
                    color:
                      field.state.value === TransactionTypeEnum.Expense
                        ? '#fff'
                        : colors.textSecondary,
                  }}
                >
                  Despesa
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                className="flex-1 py-3 rounded-xl items-center"
                style={{
                  backgroundColor:
                    field.state.value === TransactionTypeEnum.Income
                      ? colors.incomeColor
                      : 'transparent',
                }}
                onPress={() => {
                  field.handleChange(TransactionTypeEnum.Income);
                  form.setFieldValue('cardId', '');
                  form.setFieldValue('categoryId', '');
                  form.setFieldValue('goalWithdraw', false);
                  setSelectedCategory(null);
                  setSelectedCard(null);
                }}
              >
                <Text
                  className="font-semibold text-base"
                  style={{
                    color:
                      field.state.value === TransactionTypeEnum.Income
                        ? '#fff'
                        : colors.textSecondary,
                  }}
                >
                  Receita
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </form.Field>

        {isNotebookMode ? (
          <View className="flex-row gap-4 items-start">
            <View className="flex-1">
              <form.Field name="amount">
                {(field) => (
                  <View>
                    <Text
                      className="font-semibold text-base mb-3"
                      style={{ color: colors.textPrimary }}
                    >
                      Valor
                    </Text>
                    <View
                      className="flex-row items-center rounded-2xl px-4 py-3"
                      style={{
                        backgroundColor: colors.cardBackground,
                        borderWidth: 1,
                        borderColor: field.state.meta.errors.length > 0
                          ? colors.expenseColor
                          : colors.borderColor,
                      }}
                    >
                      <Text className="text-lg mr-2" style={{ color: colors.textSecondary }}>
                        R$
                      </Text>
                      <TextInput
                        className="flex-1 text-2xl font-semibold"
                        style={{ color: colors.textPrimary }}
                        placeholder="0,00"
                        placeholderTextColor={colors.textSecondary}
                        value={amountDisplay}
                        onChangeText={(text) => handleAmountChange(text, field.handleChange)}
                        keyboardType="numeric"
                      />
                    </View>
                    {field.state.meta.errors[0] && (
                      <Text className="text-sm mt-1" style={{ color: colors.expenseColor }}>
                        {String(field.state.meta.errors[0])}
                      </Text>
                    )}
                  </View>
                )}
              </form.Field>
            </View>

            <View className="flex-1">
              <form.Field name="description">
                {(field) => (
                  <View>
                    <Text
                      className="font-semibold text-base mb-3"
                      style={{ color: colors.textPrimary }}
                    >
                      Nome
                    </Text>
                    <View
                      className="rounded-2xl px-4 py-3"
                      style={{
                        backgroundColor: colors.cardBackground,
                        borderWidth: 1,
                        borderColor: field.state.meta.errors.length > 0
                          ? colors.expenseColor
                          : colors.borderColor,
                      }}
                    >
                      <TextInput
                        className="text-base"
                        style={{ color: colors.textPrimary }}
                        placeholder="Ex: Almoço no restaurante"
                        placeholderTextColor={colors.textSecondary}
                        value={field.state.value}
                        onChangeText={field.handleChange}
                      />
                    </View>
                    {field.state.meta.errors[0] && (
                      <Text className="text-sm mt-1" style={{ color: colors.expenseColor }}>
                        {String(field.state.meta.errors[0])}
                      </Text>
                    )}
                  </View>
                )}
              </form.Field>
            </View>
          </View>
        ) : (
          <>
            <form.Field name="amount">
              {(field) => (
                <View>
                  <Text
                    className="font-semibold text-base mb-3"
                    style={{ color: colors.textPrimary }}
                  >
                    Valor
                  </Text>
                  <View
                    className="flex-row items-center rounded-2xl px-4 py-3"
                    style={{
                      backgroundColor: colors.cardBackground,
                      borderWidth: 1,
                      borderColor: field.state.meta.errors.length > 0
                        ? colors.expenseColor
                        : colors.borderColor,
                    }}
                  >
                    <Text className="text-lg mr-2" style={{ color: colors.textSecondary }}>
                      R$
                    </Text>
                    <TextInput
                      className="flex-1 text-2xl font-semibold"
                      style={{ color: colors.textPrimary }}
                      placeholder="0,00"
                      placeholderTextColor={colors.textSecondary}
                      value={amountDisplay}
                      onChangeText={(text) => handleAmountChange(text, field.handleChange)}
                      keyboardType="numeric"
                    />
                  </View>
                  {field.state.meta.errors[0] && (
                    <Text className="text-sm mt-1" style={{ color: colors.expenseColor }}>
                      {String(field.state.meta.errors[0])}
                    </Text>
                  )}
                </View>
              )}
            </form.Field>

            <form.Field name="description">
              {(field) => (
                <View>
                  <Text
                    className="font-semibold text-base mb-3"
                    style={{ color: colors.textPrimary }}
                  >
                    Nome
                  </Text>
                  <View
                    className="rounded-2xl px-4 py-3"
                    style={{
                      backgroundColor: colors.cardBackground,
                      borderWidth: 1,
                      borderColor: field.state.meta.errors.length > 0
                        ? colors.expenseColor
                        : colors.borderColor,
                    }}
                  >
                    <TextInput
                      className="text-base"
                      style={{ color: colors.textPrimary }}
                      placeholder="Ex: Almoço no restaurante"
                      placeholderTextColor={colors.textSecondary}
                      value={field.state.value}
                      onChangeText={field.handleChange}
                    />
                  </View>
                  {field.state.meta.errors[0] && (
                    <Text className="text-sm mt-1" style={{ color: colors.expenseColor }}>
                      {String(field.state.meta.errors[0])}
                    </Text>
                  )}
                </View>
              )}
            </form.Field>
          </>
        )}

        {isNotebookMode ? (
          <View className="flex-row gap-4 items-start">
            <View className="flex-1">
              <form.Field name="categoryId">
                {(field) => (
                  <form.Subscribe selector={(s) => s.values.type}>
                    {(type) => (
                      <View>
                        <Text
                          className="font-semibold text-base mb-3"
                          style={{ color: colors.textPrimary }}
                        >
                          Categoria
                        </Text>
                        <TouchableOpacity
                          className="rounded-2xl p-4 flex-row items-center justify-between"
                          style={{
                            backgroundColor: colors.cardBackground,
                            borderWidth: 1,
                            borderColor: field.state.meta.errors.length > 0
                              ? colors.expenseColor
                              : colors.borderColor,
                          }}
                          activeOpacity={0.7}
                          onPress={() => {
                            setSelectionCallback<Category>('category', (cat) => {
                              setSelectedCategory(cat);
                              field.handleChange(cat.id);
                            });
                            router.push({
                              pathname: '/(stack)/categorySelect',
                              params: {
                                transactionType: type,
                                selectedId: field.state.value,
                              },
                            });
                          }}
                        >
                          {selectedCategory ? (
                            <View className="flex-row items-center gap-3">
                              <View
                                className="w-10 h-10 rounded-lg items-center justify-center"
                                style={{
                                  backgroundColor: (selectedCategory.color ?? colors.primaryGold) + '20',
                                }}
                              >
                                <Feather
                                  name={(selectedCategory.icon as any) ?? 'tag'}
                                  size={20}
                                  color={selectedCategory.color ?? colors.primaryGold}
                                />
                              </View>
                              <Text
                                className="text-base font-medium"
                                style={{ color: colors.textPrimary }}
                              >
                                {selectedCategory.name}
                              </Text>
                            </View>
                          ) : (
                            <View className="flex-row items-center gap-3">
                              <View
                                className="w-10 h-10 rounded-lg items-center justify-center"
                                style={{ backgroundColor: colors.iconBackground }}
                              >
                                <Feather name="tag" size={20} color={colors.textSecondary} />
                              </View>
                              <Text className="text-base" style={{ color: colors.textSecondary }}>
                                Escolha uma categoria
                              </Text>
                            </View>
                          )}
                          <Feather name="chevron-right" size={20} color={colors.textSecondary} />
                        </TouchableOpacity>
                        {field.state.meta.errors[0] && (
                          <Text className="text-sm mt-1" style={{ color: colors.expenseColor }}>
                            {String(field.state.meta.errors[0])}
                          </Text>
                        )}
                      </View>
                    )}
                  </form.Subscribe>
                )}
              </form.Field>
            </View>

            <View className="flex-1">
              <form.Field name="date">
                {(field) => (
                  <DatePicker
                    data={field.state.value}
                    onChangeData={(d) => handleTransactionDateChange(d, field.handleChange)}
                    label="Data da Transação"
                  />
                )}
              </form.Field>
            </View>
          </View>
        ) : (
          <>
            <form.Field name="categoryId">
              {(field) => (
                <form.Subscribe selector={(s) => s.values.type}>
                  {(type) => (
                    <View>
                      <Text
                        className="font-semibold text-base mb-3"
                        style={{ color: colors.textPrimary }}
                      >
                        Categoria
                      </Text>
                      <TouchableOpacity
                        className="rounded-2xl p-4 flex-row items-center justify-between"
                        style={{
                          backgroundColor: colors.cardBackground,
                          borderWidth: 1,
                          borderColor: field.state.meta.errors.length > 0
                            ? colors.expenseColor
                            : colors.borderColor,
                        }}
                        activeOpacity={0.7}
                        onPress={() => {
                          setSelectionCallback<Category>('category', (cat) => {
                            setSelectedCategory(cat);
                            field.handleChange(cat.id);
                          });
                          router.push({
                            pathname: '/(stack)/categorySelect',
                            params: {
                              transactionType: type,
                              selectedId: field.state.value,
                            },
                          });
                        }}
                      >
                        {selectedCategory ? (
                          <View className="flex-row items-center gap-3">
                            <View
                              className="w-10 h-10 rounded-lg items-center justify-center"
                              style={{
                                backgroundColor: (selectedCategory.color ?? colors.primaryGold) + '20',
                              }}
                            >
                              <Feather
                                name={(selectedCategory.icon as any) ?? 'tag'}
                                size={20}
                                color={selectedCategory.color ?? colors.primaryGold}
                              />
                            </View>
                            <Text
                              className="text-base font-medium"
                              style={{ color: colors.textPrimary }}
                            >
                              {selectedCategory.name}
                            </Text>
                          </View>
                        ) : (
                          <View className="flex-row items-center gap-3">
                            <View
                              className="w-10 h-10 rounded-lg items-center justify-center"
                              style={{ backgroundColor: colors.iconBackground }}
                            >
                              <Feather name="tag" size={20} color={colors.textSecondary} />
                            </View>
                            <Text className="text-base" style={{ color: colors.textSecondary }}>
                              Escolha uma categoria
                            </Text>
                          </View>
                        )}
                        <Feather name="chevron-right" size={20} color={colors.textSecondary} />
                      </TouchableOpacity>
                      {field.state.meta.errors[0] && (
                        <Text className="text-sm mt-1" style={{ color: colors.expenseColor }}>
                          {String(field.state.meta.errors[0])}
                        </Text>
                      )}
                    </View>
                  )}
                </form.Subscribe>
              )}
            </form.Field>

            <form.Field name="date">
              {(field) => (
                <DatePicker
                  data={field.state.value}
                  onChangeData={(d) => handleTransactionDateChange(d, field.handleChange)}
                  label="Data da Transação"
                />
              )}
            </form.Field>
          </>
        )}

        <form.Field name="accountId">
          {(accountField) => (
            <form.Field name="cardId">
              {(cardField) => (
                <form.Subscribe selector={(s) => s.values.type}>
                  {(type) => (
                    <View>
                      <Text
                        className="font-semibold text-base mb-3"
                        style={{ color: colors.textPrimary }}
                      >
                        {type === TransactionTypeEnum.Income ? 'Conta bancária' : 'Conta ou Cartão'}
                      </Text>
                      <TouchableOpacity
                        className="rounded-2xl p-4 flex-row items-center justify-between"
                        style={{
                          backgroundColor: colors.cardBackground,
                          borderWidth: 1,
                          borderColor: colors.borderColor,
                        }}
                        activeOpacity={0.7}
                        onPress={() => {
                          setSelectionCallback<{ type: 'account' | 'card'; item: Account | Card }>(
                            'paymentMethod',
                            (result) => {
                              if (result.type === 'account') {
                                setSelectedAccount(result.item as Account);
                                setSelectedCard(null);
                                accountField.handleChange((result.item as Account).id);
                                cardField.handleChange('');
                              } else {
                                setSelectedCard(result.item as Card);
                                setSelectedAccount(null);
                                cardField.handleChange((result.item as Card).id);
                                accountField.handleChange('');
                              }
                            },
                          );
                          router.push({
                            pathname: '/(stack)/paymentMethodSelect',
                            params: {
                              transactionType: type,
                              selectedAccountId: accountField.state.value,
                              selectedCardId: cardField.state.value,
                            },
                          });
                        }}
                      >
                        {selectedAccount && (
                          <View className="flex-row items-center gap-3">
                            <View
                              className="w-10 h-10 rounded-lg items-center justify-center"
                              style={{
                                backgroundColor:
                                  (selectedAccount.color ?? colors.primaryGold) + '20',
                              }}
                            >
                              <EntityIcon
                                icon={selectedAccount.icon}
                                size={22}
                                color={selectedAccount.color ?? colors.primaryGold}
                              />
                            </View>
                            <View>
                              <Text
                                className="text-base font-medium"
                                style={{ color: colors.textPrimary }}
                              >
                                {selectedAccount.name}
                              </Text>
                              <Text className="text-xs" style={{ color: colors.textSecondary }}>
                                {ACCOUNT_TYPE_LABELS[selectedAccount.type as AccountTypeEnum]}
                              </Text>
                            </View>
                          </View>
                        )}
                        {!selectedAccount && selectedCard && (
                          <View className="flex-row items-center gap-3">
                            <View
                              className="w-10 h-10 rounded-lg items-center justify-center"
                              style={{
                                backgroundColor:
                                  (selectedCard.color ?? colors.expenseColor) + '20',
                              }}
                            >
                              <EntityIcon
                                icon={selectedCard.icon}
                                size={22}
                                color={selectedCard.color ?? colors.expenseColor}
                                fallback="credit-card"
                              />
                            </View>
                            <View>
                              <Text
                                className="text-base font-medium"
                                style={{ color: colors.textPrimary }}
                              >
                                {selectedCard.name}
                              </Text>
                              <Text className="text-xs" style={{ color: colors.textSecondary }}>
                                Cartão de Crédito
                              </Text>
                            </View>
                          </View>
                        )}
                        {!selectedAccount && !selectedCard && (
                          <View className="flex-row items-center gap-3">
                            <View
                              className="w-10 h-10 rounded-lg items-center justify-center"
                              style={{ backgroundColor: colors.iconBackground }}
                            >
                              <Feather
                                name="credit-card"
                                size={20}
                                color={colors.textSecondary}
                              />
                            </View>
                            <Text className="text-base" style={{ color: colors.textSecondary }}>
                              Selecionar{' '}
                              {type === TransactionTypeEnum.Income ? 'conta' : 'conta ou cartão'}
                            </Text>
                          </View>
                        )}
                        <Feather name="chevron-right" size={20} color={colors.textSecondary} />
                      </TouchableOpacity>

                    </View>
                  )}
                </form.Subscribe>
              )}
            </form.Field>
          )}
        </form.Field>

        <form.Field name="paymentType">
          {(field) => (
            <View>
              <Text
                className="font-semibold text-base mb-3"
                style={{ color: colors.textPrimary }}
              >
                Tipo de Pagamento
              </Text>
              <View className="flex-row gap-2">
                {PAYMENT_TYPE_OPTIONS.map((item) => (
                  <TouchableOpacity
                    key={item.key}
                    className="flex-1 p-3 rounded-xl flex-row items-center justify-center gap-2"
                    style={{
                      backgroundColor:
                        field.state.value === item.key
                          ? colors.primaryGold
                          : colors.cardBackground,
                    }}
                    onPress={() => {
                      field.handleChange(item.key);
                      if (item.key === 'single') {
                        form.setFieldValue('frequency', '');
                        form.setFieldValue('installments', 2);
                      }
                    }}
                  >
                    <Feather
                      name={item.icon as any}
                      size={16}
                      color={
                        field.state.value === item.key ? colors.primaryGoldContrast : colors.textSecondary
                      }
                    />
                    <Text
                      className="text-sm font-medium"
                      style={{
                        color:
                          field.state.value === item.key ? colors.primaryGoldContrast : colors.textSecondary,
                      }}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </form.Field>

        <form.Subscribe selector={(s) => s.values.paymentType}>
          {(paymentType) =>
            paymentType === GroupTypeEnum.Installment ? (
              <View className="gap-4">
                <form.Field name="installments">
                  {(field) => (
                    <View>
                      <Text
                        className="font-semibold text-base mb-3"
                        style={{ color: colors.textPrimary }}
                      >
                        Número de Parcelas
                      </Text>
                      <View
                        className="rounded-2xl px-4 py-3"
                        style={{
                          backgroundColor: colors.cardBackground,
                          borderWidth: 1,
                          borderColor: field.state.meta.errors.length > 0
                            ? colors.expenseColor
                            : colors.borderColor,
                        }}
                      >
                        <TextInput
                          className="text-base"
                          style={{ color: colors.textPrimary }}
                          placeholder="Ex: 12"
                          placeholderTextColor={colors.textSecondary}
                          value={installmentsDisplay}
                          onChangeText={(t) => handleInstallmentsChange(t, field.handleChange)}
                          keyboardType="numeric"
                        />
                      </View>
                      {field.state.meta.errors[0] && (
                        <Text className="text-sm mt-1" style={{ color: colors.expenseColor }}>
                          {String(field.state.meta.errors[0])}
                        </Text>
                      )}
                    </View>
                  )}
                </form.Field>

                <form.Field name="isInstallmentValue">
                  {(field) => (
                    <form.Subscribe
                      selector={(s) => [s.values.amount, s.values.installments] as const}
                    >
                      {([amount, installments]) => (
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => field.handleChange(!field.state.value)}
                          className="flex-row items-center rounded-xl p-3"
                          style={{
                            backgroundColor: colors.cardBackground,
                            borderWidth: 1,
                            borderColor: colors.primaryGold,
                          }}
                        >
                          <View
                            className="w-5 h-5 rounded mr-3 items-center justify-center"
                            style={{
                              backgroundColor: field.state.value
                                ? colors.primaryGold
                                : 'transparent',
                              borderWidth: 2,
                              borderColor: field.state.value
                                ? colors.primaryGold
                                : colors.borderColor,
                            }}
                          >
                            {field.state.value && (
                              <Feather name="check" size={14} color={colors.primaryGoldContrast} />
                            )}
                          </View>
                          <View className="flex-1">
                            <Text
                              className="font-medium text-base mb-0.5"
                              style={{ color: colors.textPrimary }}
                            >
                              Definir valor por parcela
                            </Text>
                            <Text className="text-sm" style={{ color: colors.textSecondary }}>
                              O valor inserido será considerado como valor da parcela
                            </Text>
                            <View className="flex-row items-center gap-2 pt-1">
                              <Feather
                                name="corner-down-right"
                                size={16}
                                color={colors.textPrimary}
                              />
                              <Text className="text-sm" style={{ color: colors.textPrimary }}>
                                {field.state.value
                                  ? `${installments}x de R$ ${amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} = R$ ${(amount * installments).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                  : `${installments}x de R$ ${(amount / (installments || 1)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} = R$ ${amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                              </Text>
                            </View>
                          </View>
                        </TouchableOpacity>
                      )}
                    </form.Subscribe>
                  )}
                </form.Field>
              </View>
            ) : null
          }
        </form.Subscribe>

        <form.Subscribe selector={(s) => s.values.paymentType}>
          {(paymentType) =>
            paymentType === GroupTypeEnum.Recurring ? (
              <form.Field name="frequency">
                {(field) => (
                  <View>
                    <Text
                      className="font-semibold text-base mb-3"
                      style={{ color: colors.textPrimary }}
                    >
                      Frequência
                    </Text>
                    <View className="flex-row flex-wrap gap-2">
                      {FREQUENCY_OPTIONS.map((item) => (
                        <TouchableOpacity
                          key={item.key}
                          className="flex-1 min-w-[45%] rounded-xl p-3 items-center"
                          style={{
                            backgroundColor:
                              field.state.value === item.key
                                ? colors.primaryGold
                                : colors.cardBackground,
                          }}
                          onPress={() => field.handleChange(item.key)}
                        >
                          <Text
                            className="text-sm font-medium text-center"
                            style={{
                              color:
                                field.state.value === item.key ? colors.primaryGoldContrast : colors.textSecondary,
                            }}
                          >
                            {item.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    {field.state.meta.errors[0] && (
                      <Text className="text-sm mt-1" style={{ color: colors.expenseColor }}>
                        {String(field.state.meta.errors[0])}
                      </Text>
                    )}
                  </View>
                )}
              </form.Field>
            ) : null
          }
        </form.Subscribe>

        <form.Field name="goalId">
          {(field) => (
            <View>
              <Text
                className="font-medium text-base mb-3"
                style={{ color: colors.textPrimary }}
              >
                Meta Financeira (opcional)
              </Text>
              <TouchableOpacity
                className="rounded-xl p-4 flex-row items-center justify-between"
                style={{
                  backgroundColor: colors.cardBackground,
                  borderWidth: 1,
                  borderColor: colors.borderColor,
                }}
                onPress={() => {
                  setSelectionCallback<FinancialGoal>('goal', (goal) => {
                    setSelectedGoal(goal);
                    field.handleChange(goal.id);
                  });
                  router.push({
                    pathname: '/(stack)/goalSelect',
                    params: { selectedId: field.state.value },
                  });
                }}
                activeOpacity={0.7}
              >
                {selectedGoal ? (
                  <View className="flex-row items-center gap-3">
                    <View
                      className="w-10 h-10 rounded-lg items-center justify-center"
                      style={{
                        backgroundColor: (selectedGoal.color ?? colors.primaryGold) + '20',
                      }}
                    >
                      <Feather
                        name={(selectedGoal.icon as any) ?? 'target'}
                        size={20}
                        color={selectedGoal.color ?? colors.primaryGold}
                      />
                    </View>
                    <Text
                      className="text-base font-medium"
                      style={{ color: colors.textPrimary }}
                    >
                      {selectedGoal.title}
                    </Text>
                  </View>
                ) : (
                  <View className="flex-row items-center gap-3">
                    <View
                      className="w-10 h-10 rounded-lg items-center justify-center"
                      style={{ backgroundColor: colors.iconBackground }}
                    >
                      <Feather name="target" size={20} color={colors.textSecondary} />
                    </View>
                    <Text className="text-base" style={{ color: colors.textSecondary }}>
                      Selecionar meta
                    </Text>
                  </View>
                )}
                <Feather name="chevron-right" size={20} color={colors.textSecondary} />
              </TouchableOpacity>

              {field.state.value && (
                <TouchableOpacity
                  className="flex-row items-center gap-2 mt-2 px-1"
                  activeOpacity={0.7}
                  onPress={() => {
                    setSelectedGoal(null);
                    field.handleChange('');
                    form.setFieldValue('goalWithdraw', false);
                  }}
                >
                  <Feather name="x-circle" size={14} color={colors.textSecondary} />
                  <Text className="text-sm" style={{ color: colors.textSecondary }}>
                    Remover meta
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </form.Field>

        <form.Subscribe selector={(s) => [s.values.type, s.values.goalId] as const}>
          {([type, goalId]) =>
            type === TransactionTypeEnum.Expense && goalId ? (
              <form.Field name="goalWithdraw">
                {(field) => (
                  <View>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => field.handleChange(!field.state.value)}
                      className="p-4 rounded-xl flex-row items-center justify-between"
                      style={{
                        backgroundColor: field.state.value
                          ? colors.expenseColor + '20'
                          : colors.cardBackground,
                        borderWidth: 1,
                        borderColor: field.state.value ? colors.expenseColor : colors.borderColor,
                      }}
                    >
                      <View className="flex-row items-center gap-2 flex-1">
                        <Text className="font-medium text-base" style={{ color: colors.textPrimary }}>
                          Retirar valor da meta
                        </Text>
                        <TouchableOpacity
                          hitSlop={10}
                          onPress={() => setShowWithdrawTip((p) => !p)}
                        >
                          <Feather
                            name="info"
                            size={14}
                            color={showWithdrawTip ? colors.primaryGold : colors.textSecondary}
                          />
                        </TouchableOpacity>
                      </View>
                      <View
                        className="w-12 h-6 rounded-full p-1 justify-center"
                        style={{ backgroundColor: field.state.value ? colors.expenseColor : '#9ca3af' }}
                      >
                        <View
                          className="w-4 h-4 rounded-full bg-white"
                          style={{ alignSelf: field.state.value ? 'flex-end' : 'flex-start' }}
                        />
                      </View>
                    </TouchableOpacity>
                    {showWithdrawTip && (
                      <View
                        style={{
                          marginTop: 8,
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          borderRadius: 10,
                          backgroundColor: colors.iconBackground,
                          borderWidth: 1,
                          borderColor: colors.borderColor,
                        }}
                      >
                        <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18 }}>
                          Por padrão, uma despesa vinculada a uma meta soma o valor ao saldo da
                          meta. Ativando esta opção, o valor da despesa será subtraído do saldo da
                          meta (ex.: usar o dinheiro guardado para pagar algo).
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </form.Field>
            ) : null
          }
        </form.Subscribe>

        <form.Field name="isShared">
          {(sharedToggleField) => (
            <View className="gap-3">
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  const next = !sharedToggleField.state.value;
                  sharedToggleField.handleChange(next);
                  if (!next) {
                    setSelectedSharedGroup(null);
                    setGroupMembers([]);
                    form.setFieldValue('sharedGroupId', '');
                    form.setFieldValue('sharedMemberId', '');
                  }
                }}
                className="flex-row items-center rounded-xl p-4"
                style={{
                  backgroundColor: colors.cardBackground,
                  borderWidth: 1,
                  borderColor: sharedToggleField.state.value
                    ? colors.primaryGold
                    : colors.borderColor,
                }}>
                <View
                  className="mr-3 h-5 w-5 items-center justify-center rounded"
                  style={{
                    backgroundColor: sharedToggleField.state.value
                      ? colors.primaryGold
                      : 'transparent',
                    borderWidth: 2,
                    borderColor: sharedToggleField.state.value
                      ? colors.primaryGold
                      : colors.borderColor,
                  }}>
                  {sharedToggleField.state.value && (
                    <Feather name="check" size={14} color={colors.primaryGoldContrast} />
                  )}
                </View>
                <View className="flex-1">
                  <Text
                    className="text-base font-medium"
                    style={{ color: colors.textPrimary }}>
                    Transação compartilhada (Grupo)
                  </Text>
                  <Text className="mt-0.5 text-xs" style={{ color: colors.textSecondary }}>
                    Inclui no rateio do grupo (propaga automaticamente em parcelas e recorrências)
                  </Text>
                </View>
                <Feather
                  name="users"
                  size={18}
                  color={
                    sharedToggleField.state.value ? colors.primaryGold : colors.textSecondary
                  }
                />
              </TouchableOpacity>

              {sharedToggleField.state.value && (
                <View className="gap-3">
                  <form.Field name="sharedGroupId">
                    {(groupField) => (
                      <View>
                        <TouchableOpacity
                          className="flex-row items-center justify-between rounded-xl p-4"
                          style={{
                            backgroundColor: colors.cardBackground,
                            borderWidth: 1,
                            borderColor:
                              groupField.state.meta.errors.length > 0
                                ? colors.expenseColor
                                : colors.borderColor,
                          }}
                          activeOpacity={0.7}
                          onPress={() => {
                            setSelectionCallback<SharedGroup>('sharedGroup', (grp) => {
                              applySharedGroupSelection(grp);
                            });
                            router.push({
                              pathname: '/(stack)/sharedGroupSelect',
                              params: { selectedId: groupField.state.value },
                            });
                          }}>
                          {selectedSharedGroup ? (
                            <View className="flex-row items-center gap-3">
                              <View
                                className="h-10 w-10 items-center justify-center rounded-lg"
                                style={{
                                  backgroundColor:
                                    (selectedSharedGroup.color ?? colors.primaryGold) + '20',
                                }}>
                                <Feather
                                  name={
                                    (selectedSharedGroup.icon ??
                                      'users') as React.ComponentProps<typeof Feather>['name']
                                  }
                                  size={20}
                                  color={selectedSharedGroup.color ?? colors.primaryGold}
                                />
                              </View>
                              <View>
                                <Text
                                  className="text-base font-medium"
                                  style={{ color: colors.textPrimary }}>
                                  {selectedSharedGroup.name}
                                </Text>
                                <Text
                                  className="text-xs"
                                  style={{ color: colors.textSecondary }}>
                                  Grupo selecionado
                                </Text>
                              </View>
                            </View>
                          ) : (
                            <View className="flex-row items-center gap-3">
                              <View
                                className="h-10 w-10 items-center justify-center rounded-lg"
                                style={{ backgroundColor: colors.iconBackground }}>
                                <Feather name="users" size={20} color={colors.textSecondary} />
                              </View>
                              <Text className="text-base" style={{ color: colors.textSecondary }}>
                                Selecionar grupo compartilhado
                              </Text>
                            </View>
                          )}
                          <Feather name="chevron-right" size={20} color={colors.textSecondary} />
                        </TouchableOpacity>
                      </View>
                    )}
                  </form.Field>

                  {selectedSharedGroup && groupMembers.length > 0 && (
                    <form.Field name="sharedMemberId">
                      {(memberField) => (
                        <form.Subscribe selector={(s) => s.values.date}>
                          {(txDate) => {
                            const eligibleMembers = groupMembers.filter((m) =>
                              isMemberActiveAt(m, txDate.getTime()),
                            );
                            return (
                              <View
                                className="rounded-xl p-4"
                                style={{
                                  backgroundColor: colors.cardBackground,
                                  borderWidth: 1,
                                  borderColor: colors.borderColor,
                                }}>
                                <Text
                                  className="mb-2.5 text-sm font-semibold"
                                  style={{ color: colors.textPrimary }}>
                                  Pessoa que está com esta transação na conta
                                </Text>
                                <View className="flex-row flex-wrap gap-2">
                                  {eligibleMembers.map((member) => {
                                    const selected = memberField.state.value === member.id;
                                    return (
                                      <TouchableOpacity
                                        key={member.id}
                                        activeOpacity={0.8}
                                        onPress={() => memberField.handleChange(member.id)}
                                        className="flex-row items-center gap-2 rounded-xl px-3.5 py-2.5"
                                        style={{
                                          backgroundColor: selected
                                            ? member.color + '28'
                                            : colors.iconBackground,
                                          borderWidth: 1.5,
                                          borderColor: selected
                                            ? member.color
                                            : colors.borderColor,
                                        }}>
                                        <View
                                          className="h-2.5 w-2.5 rounded-full"
                                          style={{ backgroundColor: member.color }}
                                        />
                                        <Text
                                          className="text-sm font-semibold"
                                          style={{
                                            color: selected ? member.color : colors.textPrimary,
                                          }}>
                                          {getMemberDisplayName(member, 'app')}
                                        </Text>
                                      </TouchableOpacity>
                                    );
                                  })}
                                </View>
                              </View>
                            );
                          }}
                        </form.Subscribe>
                      )}
                    </form.Field>
                  )}
                </View>
              )}
            </View>
          )}
        </form.Field>

        <form.Field name="status">
          {(field) => (
            <View>
              <Text
                className="font-semibold text-base mb-3"
                style={{ color: colors.textPrimary }}
              >
                Status de Pagamento
              </Text>
              <TouchableOpacity
                className="p-4 rounded-xl flex-row items-center justify-between"
                style={{
                  backgroundColor:
                    field.state.value === TransactionStatusEnum.Paid
                      ? colors.incomeColor + '30'
                      : colors.cardBackground,
                }}
                onPress={() =>
                  field.handleChange(
                    field.state.value === TransactionStatusEnum.Paid
                      ? TransactionStatusEnum.Pending
                      : TransactionStatusEnum.Paid,
                  )
                }
                activeOpacity={0.7}
              >
                <View className="flex-row items-center gap-3">
                  <View
                    className="w-10 h-10 rounded-lg items-center justify-center"
                    style={{
                      backgroundColor:
                        field.state.value === TransactionStatusEnum.Paid
                          ? colors.incomeColor + '30'
                          : colors.iconBackground,
                    }}
                  >
                    <Feather
                      name={
                        field.state.value === TransactionStatusEnum.Paid
                          ? 'check-circle'
                          : 'circle'
                      }
                      size={20}
                      color={
                        field.state.value === TransactionStatusEnum.Paid
                          ? colors.incomeColor
                          : colors.textSecondary
                      }
                    />
                  </View>
                  <Text className="font-medium text-base" style={{ color: colors.textPrimary }}>
                    {field.state.value === TransactionStatusEnum.Paid
                      ? 'Transação paga'
                      : 'Marcar como pago'}
                  </Text>
                </View>

                <View
                  className="w-12 h-6 rounded-full p-1 justify-center"
                  style={{
                    backgroundColor:
                      field.state.value === TransactionStatusEnum.Paid ? '#16a34a' : '#9ca3af',
                  }}
                >
                  <View
                    className="w-4 h-4 rounded-full bg-white"
                    style={{
                      alignSelf:
                        field.state.value === TransactionStatusEnum.Paid
                          ? 'flex-end'
                          : 'flex-start',
                    }}
                  />
                </View>
              </TouchableOpacity>
            </View>
          )}
        </form.Field>

        <form.Subscribe selector={(s) => s.values.paymentType}>
          {(paymentType) =>
            paymentType === GroupTypeEnum.Recurring ? (
              <form.Field name="isSubscription">
                {(field) => (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => field.handleChange(!field.state.value)}
                    className="flex-row items-center rounded-xl p-3"
                    style={{
                      backgroundColor: colors.cardBackground,
                      borderWidth: 1,
                      borderColor: field.state.value ? colors.primaryGold : colors.borderColor,
                    }}
                  >
                    <View
                      className="w-5 h-5 rounded mr-3 items-center justify-center"
                      style={{
                        backgroundColor: field.state.value ? colors.primaryGold : 'transparent',
                        borderWidth: 2,
                        borderColor: field.state.value ? colors.primaryGold : colors.borderColor,
                      }}
                    >
                      {field.state.value && (
                        <Feather name="check" size={14} color={colors.primaryGoldContrast} />
                      )}
                    </View>
                    <View className="flex-1">
                      <Text
                        className="font-medium text-base"
                        style={{ color: colors.textPrimary }}
                      >
                        É uma assinatura
                      </Text>
                      <Text className="text-sm" style={{ color: colors.textSecondary }}>
                        Netflix, Spotify, planos mensais...
                      </Text>
                    </View>
                    <Feather name="repeat" size={18} color={field.state.value ? colors.primaryGold : colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </form.Field>
            ) : null
          }
        </form.Subscribe>

        <form.Subscribe selector={(s) => s.isSubmitting}>
          {(isSubmitting) => (
            <TouchableOpacity
              className="py-4 rounded-2xl items-center mt-4"
              style={{
                backgroundColor: isSubmitting ? colors.disabled : colors.primaryGold,
              }}
              onPress={form.handleSubmit}
              disabled={isSubmitting}
              activeOpacity={0.8}
            >
              <Text className="font-bold text-lg" style={{ color: colors.primaryGoldContrast }}>
                {isSubmitting ? 'Criando...' : 'Criar Transação'}
              </Text>
            </TouchableOpacity>
          )}
        </form.Subscribe>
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

export default function AddTransaction() {
  return <AddTransactionForm />;
}

