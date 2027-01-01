import { and, desc, eq, gte, isNull, lte, ne } from 'drizzle-orm';
import { db } from 'db/client';
import { getMonthRange } from 'utils/calendar';
import {
  bankAccounts,
  categories,
  transactions,
  type BankAccount,
  type PluggyTransaction,
  type Transaction,
} from 'db/schema';

export interface MatchCandidate {
  transaction: Transaction;
  categoryName: string | null;
  categoryIcon?: string | null;
  categoryColor?: string | null;
  /** Lower = better match (0..100). */
  score: number;
  dayDiff: number;
  /** Number of staging transactions already linked to this transaction. */
  linkedCount?: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 3;

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Simple similarity by common tokens (0..1). */
export function descriptionSimilarity(a: string, b: string): number {
  const tokensA = new Set(normalizeText(a).split(' ').filter((t) => t.length >= 3));
  const tokensB = new Set(normalizeText(b).split(' ').filter((t) => t.length >= 3));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let common = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) common += 1;
  }
  return common / Math.max(tokensA.size, tokensB.size);
}

export interface MatchContext {
  candidatePool?: Transaction[];
  allActiveTransactions?: Transaction[];
  linkedCountsByTxId?: Map<string, number>;
  catMap?: Map<string, string>;
  catMetaMap?: Map<string, { icon: string | null; color: string | null }>;
}

function resolveCategoryMaps(context?: MatchContext): {
  catMap: Map<string, string>;
  catMetaMap: Map<string, { icon: string | null; color: string | null }>;
} {
  let catMap = context?.catMap;
  let catMetaMap = context?.catMetaMap;
  if (!catMap || !catMetaMap) {
    const allCats = db.select().from(categories).all();
    if (!catMap) {
      catMap = new Map<string, string>();
      for (const c of allCats) {
        catMap.set(c.id, c.name);
      }
    }
    if (!catMetaMap) {
      catMetaMap = new Map<string, { icon: string | null; color: string | null }>();
      for (const c of allCats) {
        catMetaMap.set(c.id, { icon: c.icon ?? null, color: c.color ?? null });
      }
    }
  }
  return { catMap, catMetaMap };
}

/**
 * Searches main transactions (`transactions`) that may match a staging item:
 * - No `externalId` yet (not linked to another bank transaction)
 * - Not canceled
 * - Same `type` (income/expense)
 * - Equal amount (tolerance of R$ 0.02)
 * - Date within ±3 days
 * - Same account/card when the bank account is already mapped
 */
export function findMatchCandidates(
  staging: PluggyTransaction,
  bankAccount?: BankAccount | null,
  context?: MatchContext
): MatchCandidate[] {
  const account =
    bankAccount !== undefined
      ? bankAccount
      : (db.select().from(bankAccounts).where(eq(bankAccounts.id, staging.bankAccountId)).get() ??
        null);

  const minDate = staging.date - WINDOW_DAYS * DAY_MS;
  const maxDate = staging.date + WINDOW_DAYS * DAY_MS;

  const rows = context?.candidatePool
    ? context.candidatePool.filter(
        (tx) =>
          tx.externalId == null &&
          tx.status !== 'cancelled' &&
          tx.type === staging.type &&
          tx.date >= minDate &&
          tx.date <= maxDate
      )
    : db
        .select()
        .from(transactions)
        .where(
          and(
            isNull(transactions.sharedGroupId),
            isNull(transactions.externalId),
            ne(transactions.status, 'cancelled'),
            eq(transactions.type, staging.type),
            gte(transactions.date, minDate),
            lte(transactions.date, maxDate)
          )
        )
        .all();

  const { catMap, catMetaMap } = resolveCategoryMaps(context);

  const candidates: MatchCandidate[] = [];

  for (const tx of rows) {
    if (Math.abs(tx.amount - staging.amount) > 0.02) continue;

    if (account?.type === 'CREDIT' && account.localCardId && tx.cardId && tx.cardId !== account.localCardId) {
      continue;
    }
    if (account?.type === 'BANK' && account.localAccountId && tx.accountId && tx.accountId !== account.localAccountId) {
      continue;
    }

    const dayDiff = Math.round(Math.abs(tx.date - staging.date) / DAY_MS);
    const sim = descriptionSimilarity(tx.description, staging.description);
    const sameTargetBonus =
      (account?.localAccountId && tx.accountId === account.localAccountId) ||
      (account?.localCardId && tx.cardId === account.localCardId)
        ? -10
        : 0;

    const score = dayDiff * 10 - Math.round(sim * 20) + sameTargetBonus;
    const catMeta = tx.categoryId ? catMetaMap.get(tx.categoryId) : undefined;
    candidates.push({
      transaction: tx,
      categoryName: tx.categoryId ? (catMap.get(tx.categoryId) ?? null) : null,
      categoryIcon: catMeta?.icon ?? null,
      categoryColor: catMeta?.color ?? null,
      score,
      dayDiff,
    });
  }

  candidates.sort((a, b) => a.score - b.score);
  return candidates;
}

/**
 * Manual search of existing transactions (without `externalId`) for the link modal.
 */
export function searchManualLinkTargets(
  staging: PluggyTransaction,
  query: string,
  limit = 30,
  context?: MatchContext
): MatchCandidate[] {
  const q = normalizeText(query);
  const rows = context?.candidatePool
    ? context.candidatePool
        .filter((tx) => tx.externalId == null && tx.status !== 'cancelled' && tx.type === staging.type)
        .sort((a, b) => b.date - a.date)
        .slice(0, 100)
    : db
        .select()
        .from(transactions)
        .where(
          and(
            isNull(transactions.sharedGroupId),
            isNull(transactions.externalId),
            ne(transactions.status, 'cancelled'),
            eq(transactions.type, staging.type)
          )
        )
        .orderBy(desc(transactions.date))
        .limit(100)
        .all();

  const { catMap } = resolveCategoryMaps(context);

  const matches: MatchCandidate[] = [];
  for (const tx of rows) {
    const descMatch = !q || normalizeText(tx.description).includes(q);
    const amountMatch = Math.abs(tx.amount - staging.amount) < 0.01;
    if (!descMatch && !amountMatch) continue;

    const dayDiff = Math.round(Math.abs(tx.date - staging.date) / DAY_MS);
    const sim = descriptionSimilarity(tx.description, staging.description);
    const amountBonus = amountMatch ? -20 : 0;
    const score = dayDiff * 5 - Math.round(sim * 20) + amountBonus;

    matches.push({
      transaction: tx,
      categoryName: tx.categoryId ? (catMap.get(tx.categoryId) ?? null) : null,
      score,
      dayDiff,
    });
    if (matches.length >= limit) break;
  }

  matches.sort((a, b) => a.score - b.score);
  return matches;
}

/**
 * Searches existing non-cancelled transactions of the same type within a specific month/year
 * for 1:N manual linking, ordered by date descending.
 */
export function searchManualLinkTargetsByMonth(
  staging: PluggyTransaction,
  year: number,
  month: number,
  query: string,
  context?: MatchContext
): MatchCandidate[] {
  const { start: monthStart, end: monthEnd } = getMonthRange(year, month);
  const q = normalizeText(query);
  const rawQuery = query.trim().toLowerCase();

  const rows = context?.allActiveTransactions
    ? context.allActiveTransactions.filter(
        (tx) =>
          tx.status !== 'cancelled' &&
          tx.type === staging.type &&
          tx.date >= monthStart &&
          tx.date <= monthEnd
      )
    : db
        .select()
        .from(transactions)
        .where(
          and(
            isNull(transactions.sharedGroupId),
            ne(transactions.status, 'cancelled'),
            eq(transactions.type, staging.type),
            gte(transactions.date, monthStart),
            lte(transactions.date, monthEnd)
          )
        )
        .orderBy(desc(transactions.date))
        .all();

  const { catMap, catMetaMap } = resolveCategoryMaps(context);

  const linkedCounts = context?.linkedCountsByTxId;
  const matches: MatchCandidate[] = [];

  for (const tx of rows) {
    if (rawQuery) {
      const descMatch = q.length > 0 && normalizeText(tx.description).includes(q);
      const formattedVal = tx.amount.toFixed(2).replace('.', ',');
      const valMatch = formattedVal.includes(rawQuery) || tx.amount.toFixed(2).includes(rawQuery);
      if (!descMatch && !valMatch) continue;
    }

    const dayDiff = Math.round(Math.abs(tx.date - staging.date) / DAY_MS);
    const catMeta = tx.categoryId ? catMetaMap.get(tx.categoryId) : undefined;

    matches.push({
      transaction: tx,
      categoryName: tx.categoryId ? (catMap.get(tx.categoryId) ?? null) : null,
      categoryIcon: catMeta?.icon ?? null,
      categoryColor: catMeta?.color ?? null,
      score: 0,
      dayDiff,
      linkedCount: linkedCounts?.get(tx.id) ?? (tx.externalId ? 1 : 0),
    });
  }

  matches.sort((a, b) => b.transaction.date - a.transaction.date);
  return matches;
}

