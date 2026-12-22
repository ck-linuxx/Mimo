/**
 * Minimal Pluggy API response types used by mimo.
 * Reference: https://docs.pluggy.ai/pt/reference
 */

export interface PluggyAuthResponse {
  apiKey: string;
}

export interface PluggyConnector {
  id?: number;
  name?: string;
  imageUrl?: string;
}

export interface PluggyItem {
  id: string;
  status: string;
  executionStatus?: string;
  connector?: PluggyConnector;
  lastUpdatedAt?: string | null;
}

export interface PluggyCreditData {
  creditLimit?: number | null;
  balanceCloseDate?: string | null;
  balanceDueDate?: string | null;
}

export interface PluggyAccount {
  id: string;
  type: 'BANK' | 'CREDIT' | string;
  subtype?: string;
  name: string;
  number?: string | null;
  balance?: number | null;
  currencyCode?: string | null;
  creditData?: PluggyCreditData | null;
}

export interface PluggyCreditCardMetadata {
  installmentNumber?: number | null;
  totalInstallments?: number | null;
}

export interface PluggyTransactionDto {
  id: string;
  accountId: string;
  description: string;
  amount: number;
  date: string;
  type: 'CREDIT' | 'DEBIT';
  status?: 'POSTED' | 'PENDING' | string;
  category?: string | null;
  operationType?: string | null;
  currencyCode?: string | null;
  amountInAccountCurrency?: number | null;
  creditCardMetadata?: PluggyCreditCardMetadata | null;
}

/** Investment returned by GET /v2/investments (almost all fields can be null). */
export interface PluggyInvestmentDto {
  id: string;
  name: string | null;
  code: string | null;
  isin: string | null;
  type: string | null;
  subtype: string | null;
  status: string | null;
  itemId: string;
  currencyCode: string | null;
  balance: number | null;
  value: number | null;
  quantity: number | null;
  amount: number | null;
  amountOriginal: number | null;
  amountProfit: number | null;
  amountWithdrawal: number | null;
  lastMonthRate: number | null;
  lastTwelveMonthsRate: number | null;
  annualRate: number | null;
  issuer: string | null;
  institution: { name?: string | null } | null;
  dueDate: string | null;
  purchaseDate: string | null;
  date: string | null;
}

export interface PluggyListResponse<T> {
  results: T[];
}

/** Response from GET /v2/transactions (cursor pagination). */
export interface PluggyCursorResponse<T> extends PluggyListResponse<T> {
  /** Ready-to-use query string (e.g., `?accountId=...&after=...`) or null on the last page. */
  next: string | null;
}

export type PluggyErrorKind = 'network' | 'auth' | 'rate_limit' | 'server' | 'unknown';

export class PluggyError extends Error {
  kind: PluggyErrorKind;
  status?: number;

  constructor(kind: PluggyErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'PluggyError';
    this.kind = kind;
    this.status = status;
  }
}
