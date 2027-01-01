import { db } from 'db/client';
import {
  categories,
  type BankAccount,
  type Card,
  type Category,
  type NewTransaction,
  type PluggyTransaction,
} from 'db/schema';
import { computeCardDueDate } from 'utils/cardDueDate';
import type { PluggyTransactionDto } from 'services/pluggy/types';

/**
 * Converts a Pluggy API transaction into data for upserting into the staging table (`pluggy_transactions`).
 * For credit cards and checking accounts, Pluggy provides `type: 'DEBIT' | 'CREDIT'`.
 * - DEBIT → expense
 * - CREDIT → income (revenue / refund)
 * The amount is always stored as positive (`Math.abs`).
 */
export function mapDtoToStagingValues(
  dto: PluggyTransactionDto,
  bankAccountId: string,
  now: number = Date.now()
): Omit<
  PluggyTransaction,
  'id' | 'reviewStatus' | 'importedTransactionId' | 'bankChangedAt' | 'reviewedAt' | 'createdAt'
> {
  const parsedDate = Date.parse(dto.date);
  const dateMs = Number.isNaN(parsedDate) ? now : parsedDate;
  const rawAmount = dto.amountInAccountCurrency ?? dto.amount ?? 0;
  const amount = Math.abs(rawAmount);
  const type = dto.type === 'CREDIT' ? 'income' : 'expense';

  return {
    externalId: dto.id,
    bankAccountId,
    description: (dto.description || 'Transação bancária').trim(),
    amount,
    type,
    date: dateMs,
    externalStatus: dto.status ?? 'POSTED',
    operationType: dto.operationType ?? null,
    category: dto.category ?? null,
    installmentNumber: dto.creditCardMetadata?.installmentNumber ?? null,
    totalInstallments: dto.creditCardMetadata?.totalInstallments ?? null,
    currency: dto.currencyCode ?? 'BRL',
    amountInAccountCurrency: dto.amountInAccountCurrency ?? null,
    updatedAt: now,
  };
}

/** Checks whether the transaction is a credit card bill payment (to warn about likely duplicates). */
export function isInvoicePayment(item: Pick<PluggyTransaction, 'operationType' | 'description'>): boolean {
  const op = (item.operationType ?? '').toUpperCase();
  if (op === 'PAGAMENTO_FATURA' || op === 'PAGAMENTO') return true;
  const desc = item.description.toLowerCase();
  return desc.includes('pagamento de fatura') || desc.includes('pagto fatura');
}

/** Map of keywords (Pluggy English/Portuguese) to default mimo category names. */
const CATEGORY_KEYWORDS: Array<{ keywords: string[]; targetName: string }> = [
  { keywords: ['food', 'restaurant', 'eating', 'aliment', 'restaurante', 'lanche', 'ifood', 'delivery'], targetName: 'Alimentação' },
  { keywords: ['grocer', 'supermarket', 'mercado', 'supermercado', 'hortifruti'], targetName: 'Mercado' },
  { keywords: ['transport', 'taxi', 'uber', '99', 'fuel', 'gas', 'combust', 'parking', 'estacionamento', 'pedagio'], targetName: 'Transporte' },
  { keywords: ['housing', 'rent', 'aluguel', 'condominio', 'energia', 'luz', 'agua', 'gas', 'internet', 'moradia'], targetName: 'Moradia' },
  { keywords: ['health', 'pharmacy', 'farmacia', 'hospital', 'medical', 'saude', 'dentist', 'medico'], targetName: 'Saúde' },
  { keywords: ['education', 'school', 'university', 'course', 'educa', 'faculdade', 'curso', 'livro'], targetName: 'Educação' },
  { keywords: ['entertainment', 'leisure', 'cinema', 'games', 'bar', 'lazer', 'show'], targetName: 'Lazer' },
  { keywords: ['shopping', 'clothing', 'apparel', 'roupa', 'vestuario', 'calcado'], targetName: 'Roupas' },
  { keywords: ['subscription', 'streaming', 'netflix', 'spotify', 'assinatura', 'digital services'], targetName: 'Assinaturas' },
  { keywords: ['pet', 'veterin'], targetName: 'Pets' },
  { keywords: ['travel', 'hotel', 'airline', 'flight', 'viagem', 'hospedagem', 'passagem'], targetName: 'Viagem' },
  { keywords: ['salary', 'payroll', 'salario', 'remuneracao'], targetName: 'Salário' },
  { keywords: ['freelance', 'service', 'servico'], targetName: 'Freelance' },
  { keywords: ['investment', 'dividend', 'interest', 'investimento', 'rendimento'], targetName: 'Investimentos' },
  { keywords: ['transfer', 'pix', 'ted', 'doc', 'same person transfer', 'transferencia'], targetName: 'Transferência' },
  { keywords: ['gift', 'donation', 'presente', 'doacao'], targetName: 'Presentes' },
];

/**
 * Suggests the most suitable local `categoryId` based on Pluggy's category/description.
 */
export function suggestCategoryId(
  item: Pick<PluggyTransaction, 'category' | 'description' | 'type'>,
  allCategories?: Category[]
): string | null {
  const list = allCategories ?? db.select().from(categories).all();
  if (list.length === 0) return null;

  const haystack = `${item.category ?? ''} ${item.description ?? ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const compatible = list.filter((c) => c.type === item.type || c.type === 'both');
  const pool = compatible.length > 0 ? compatible : list;

  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      const found = pool.find((c) => c.name.toLowerCase() === rule.targetName.toLowerCase());
      if (found) return found.id;
    }
  }

  const fallbackName = item.type === 'income' ? 'Outros Rendimentos' : 'Outros';
  const fallback =
    pool.find((c) => c.name.toLowerCase() === fallbackName.toLowerCase()) ??
    pool.find((c) => c.name.toLowerCase() === 'outros') ??
    pool[0];

  return fallback?.id ?? null;
}

/** Computes the billingPeriod (YYYY-MM) from the due date timestamp. */
export function computeBillingPeriod(dueDateMs: number): string {
  const d = new Date(dueDateMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export interface StagingImportOverrides {
  description?: string;
  amount?: number;
  type?: 'income' | 'expense';
  date?: number;
  status?: 'paid' | 'pending';
  categoryId?: string | null;
  accountId?: string | null;
  cardId?: string | null;
  goalId?: string | null;
  notes?: string | null;
  sharedGroupId?: string | null;
  sharedMemberId?: string | null;
}

/**
 * Converts a staging item into a row ready for insertion into `transactions`.
 */
export function mapStagingToNewTransaction(
  staging: PluggyTransaction,
  bankAccount: BankAccount | null,
  card: Card | null,
  overrides: StagingImportOverrides = {},
  allCategories?: Category[]
): NewTransaction {
  const now = Date.now();
  const date = overrides.date ?? staging.date;
  const type = overrides.type ?? staging.type;
  const amount = overrides.amount ?? staging.amount;
  const description = (overrides.description ?? staging.description).trim() || staging.description;

  const isCredit = bankAccount?.type === 'CREDIT';
  const cardId = overrides.cardId !== undefined ? overrides.cardId : (bankAccount?.localCardId ?? null);
  const fallbackAccountId = isCredit ? (card?.accountId ?? null) : (bankAccount?.localAccountId ?? null);
  const accountId = overrides.accountId !== undefined ? overrides.accountId : fallbackAccountId;

  const defaultStatus = staging.externalStatus === 'PENDING' ? 'pending' : 'paid';
  const status = overrides.status ?? (isCredit ? 'pending' : defaultStatus);

  const closingDay = card?.closingDay ?? bankAccount?.closingDay ?? null;
  const dueDate = cardId ? computeCardDueDate(new Date(date), closingDay) : date;
  const billingPeriod = cardId ? computeBillingPeriod(dueDate) : null;

  const categoryId =
    overrides.categoryId !== undefined
      ? overrides.categoryId
      : suggestCategoryId({ category: staging.category, description, type }, allCategories);

  return {
    description,
    amount,
    type,
    date,
    billingPeriod,
    dueDate,
    paidAt: status === 'paid' ? date : null,
    status,
    categoryId,
    accountId,
    cardId,
    goalId: overrides.goalId ?? null,
    goalWithdraw: false,
    transactionGroupId: null,
    installmentNumber: staging.installmentNumber ?? null,
    notes: overrides.notes ?? null,
    isSubscription: false,
    source: 'pluggy',
    externalId: staging.externalId,
    externalStatus: staging.externalStatus ?? 'POSTED',
    sharedGroupId: overrides.sharedGroupId ?? null,
    sharedMemberId: overrides.sharedMemberId ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

