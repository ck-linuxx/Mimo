import { and, eq, inArray, isNull, ne } from 'drizzle-orm';
import { db, expo } from 'db/client';
import {
  bankAccounts,
  cards,
  categories,
  pluggyTransactions,
  transactions,
  type BankAccount,
  type Card,
  type Category,
  type PluggyTransaction,
} from 'db/schema';
import { generateId } from 'utils/generateId';
import {
  isInvoicePayment,
  mapStagingToNewTransaction,
  type StagingImportOverrides,
} from 'utils/pluggy/mappersPluggy';
import { findMatchCandidates, type MatchContext } from 'utils/pluggy/matchingPluggy';
import {
  getSharedGroupOwnerMember,
  syncConsolidatedTransactionsForGroup,
} from 'services/sharedGroups/sharedGroupService';

const BATCH_SIZE = 10;

export type BulkProgressCallback = (current: number, total: number) => void;

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function importSingleInTransaction(
  staging: PluggyTransaction,
  bankAccountsMap: Map<string, BankAccount>,
  cardsMap: Map<string, Card>,
  allCats: Category[],
  existingExtMap: Map<string, string>,
  now: number,
  overrides: StagingImportOverrides = {}
): string {
  const bankAccount = bankAccountsMap.get(staging.bankAccountId) ?? null;
  const targetCardId =
    overrides.cardId !== undefined ? overrides.cardId : (bankAccount?.localCardId ?? null);
  const card = targetCardId ? (cardsMap.get(targetCardId) ?? null) : null;

  const newTx = mapStagingToNewTransaction(staging, bankAccount, card, overrides, allCats);
  const existingTxId = existingExtMap.get(staging.externalId);
  const finalTxId = existingTxId ?? generateId();

  if (!existingTxId) {
    db.insert(transactions)
      .values({ ...newTx, id: finalTxId })
      .run();
    existingExtMap.set(staging.externalId, finalTxId);
  }

  db.update(pluggyTransactions)
    .set({
      reviewStatus: 'imported',
      importedTransactionId: finalTxId,
      bankChangedAt: null,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(pluggyTransactions.id, staging.id))
    .run();

  return finalTxId;
}

/**
 * Imports a staging item (`pluggy_transactions`), creating a new transaction in `transactions`.
 */
export function importStagingTransaction(
  stagingId: string,
  overrides: StagingImportOverrides = {}
): string {
  const staging = db
    .select()
    .from(pluggyTransactions)
    .where(eq(pluggyTransactions.id, stagingId))
    .get();

  if (!staging) {
    throw new Error('Transação de staging não encontrada.');
  }

  const bankAccount =
    db.select().from(bankAccounts).where(eq(bankAccounts.id, staging.bankAccountId)).get() ?? null;

  const targetCardId =
    overrides.cardId !== undefined ? overrides.cardId : (bankAccount?.localCardId ?? null);
  const card = targetCardId
    ? (db.select().from(cards).where(eq(cards.id, targetCardId)).get() ?? null)
    : null;

  const allCats = db.select().from(categories).all();
  const bankAccountsMap = new Map<string, BankAccount>();
  if (bankAccount) bankAccountsMap.set(bankAccount.id, bankAccount);
  const cardsMap = new Map<string, Card>();
  if (card) cardsMap.set(card.id, card);

  const existingByExt = db
    .select({ id: transactions.id })
    .from(transactions)
    .where(eq(transactions.externalId, staging.externalId))
    .get();

  const existingExtMap = new Map<string, string>();
  if (existingByExt) existingExtMap.set(staging.externalId, existingByExt.id);

  let finalId = '';
  const now = Date.now();
  const resolvedOverrides: StagingImportOverrides = { ...overrides };
  if (resolvedOverrides.sharedGroupId && !resolvedOverrides.sharedMemberId) {
    const owner = getSharedGroupOwnerMember(resolvedOverrides.sharedGroupId);
    resolvedOverrides.sharedMemberId = owner?.id ?? null;
  }

  expo.withTransactionSync(() => {
    finalId = importSingleInTransaction(
      staging,
      bankAccountsMap,
      cardsMap,
      allCats,
      existingExtMap,
      now,
      resolvedOverrides
    );
  });

  if (resolvedOverrides.sharedGroupId) {
    syncConsolidatedTransactionsForGroup(resolvedOverrides.sharedGroupId);
  }

  return finalId;
}

/**
 * Links a staging item to an existing transaction in `transactions` (1:N supported),
 * preserving the category, notes, attachments, and description already set by the user.
 */
export function linkStagingTransaction(stagingId: string, targetTransactionId: string): void {
  const staging = db
    .select()
    .from(pluggyTransactions)
    .where(eq(pluggyTransactions.id, stagingId))
    .get();
  if (!staging) throw new Error('Transação de staging não encontrada.');

  const target = db
    .select()
    .from(transactions)
    .where(eq(transactions.id, targetTransactionId))
    .get();
  if (!target) throw new Error('Transação principal não encontrada.');

  const now = Date.now();
  const shouldMarkPaid =
    staging.externalStatus === 'POSTED' && target.status === 'pending' && !target.cardId;
  const shouldSetExternalId = !target.externalId;

  expo.withTransactionSync(() => {
    if (shouldSetExternalId || shouldMarkPaid) {
      db.update(transactions)
        .set({
          ...(shouldSetExternalId
            ? {
                externalId: staging.externalId,
                externalStatus: staging.externalStatus ?? 'POSTED',
                source: 'pluggy',
              }
            : {}),
          ...(shouldMarkPaid ? { status: 'paid', paidAt: target.paidAt ?? staging.date } : {}),
          updatedAt: now,
        })
        .where(eq(transactions.id, target.id))
        .run();
    }

    db.update(pluggyTransactions)
      .set({
        reviewStatus: 'linked',
        importedTransactionId: target.id,
        bankChangedAt: null,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(pluggyTransactions.id, staging.id))
      .run();
  });
}

/**
 * Marks a staging transaction as ignored. It remains in the local database so it does not reappear on future syncs.
 */
export function ignoreStagingTransaction(stagingId: string): void {
  const now = Date.now();
  db.update(pluggyTransactions)
    .set({
      reviewStatus: 'ignored',
      bankChangedAt: null,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(pluggyTransactions.id, stagingId))
    .run();
}

/**
 * Reverts a previous decision (`imported`, `linked`, or `ignored`), returning the item to `pending`.
 * - If `imported`: deletes the created transaction from `transactions`.
 * - If `linked`: clears `externalId`, `externalStatus`, and restores `source='manual'` on the main
 *   transaction only when no other linked staging items remain; otherwise swaps `externalId` if needed.
 */
export function undoStagingDecision(stagingId: string): void {
  const staging = db
    .select()
    .from(pluggyTransactions)
    .where(eq(pluggyTransactions.id, stagingId))
    .get();
  if (!staging) return;

  const now = Date.now();
  let affectedSharedGroupId: string | null = null;
  if (staging.importedTransactionId) {
    const linkedTx = db
      .select({ sharedGroupId: transactions.sharedGroupId })
      .from(transactions)
      .where(eq(transactions.id, staging.importedTransactionId))
      .get();
    affectedSharedGroupId = linkedTx?.sharedGroupId ?? null;
  }

  expo.withTransactionSync(() => {
    if (staging.reviewStatus === 'imported' && staging.importedTransactionId) {
      const dependentLinked = db
        .select()
        .from(pluggyTransactions)
        .where(
          and(
            eq(pluggyTransactions.importedTransactionId, staging.importedTransactionId),
            eq(pluggyTransactions.reviewStatus, 'linked'),
            ne(pluggyTransactions.id, staging.id)
          )
        )
        .all();
      if (dependentLinked.length > 0) {
        db.update(pluggyTransactions)
          .set({
            reviewStatus: 'pending',
            importedTransactionId: null,
            bankChangedAt: null,
            reviewedAt: null,
            updatedAt: now,
          })
          .where(inArray(pluggyTransactions.id, dependentLinked.map((d) => d.id)))
          .run();
      }
      db.delete(transactions).where(eq(transactions.id, staging.importedTransactionId)).run();
    } else if (staging.reviewStatus === 'linked' && staging.importedTransactionId) {
      const remainingLinked = db
        .select()
        .from(pluggyTransactions)
        .where(
          and(
            eq(pluggyTransactions.importedTransactionId, staging.importedTransactionId),
            inArray(pluggyTransactions.reviewStatus, ['linked', 'imported']),
            ne(pluggyTransactions.id, staging.id)
          )
        )
        .all();

      if (remainingLinked.length === 0) {
        db.update(transactions)
          .set({
            externalId: null,
            externalStatus: null,
            source: 'manual',
            updatedAt: now,
          })
          .where(eq(transactions.id, staging.importedTransactionId))
          .run();
      } else {
        const targetTx = db
          .select()
          .from(transactions)
          .where(eq(transactions.id, staging.importedTransactionId))
          .get();
        if (targetTx && targetTx.externalId === staging.externalId) {
          const fallback = remainingLinked[0];
          db.update(transactions)
            .set({
              externalId: fallback.externalId,
              externalStatus: fallback.externalStatus ?? 'POSTED',
              updatedAt: now,
            })
            .where(eq(transactions.id, staging.importedTransactionId))
            .run();
        }
      }
    }

    db.update(pluggyTransactions)
      .set({
        reviewStatus: 'pending',
        importedTransactionId: null,
        bankChangedAt: null,
        reviewedAt: null,
        updatedAt: now,
      })
      .where(eq(pluggyTransactions.id, staging.id))
      .run();
  });

  if (affectedSharedGroupId) {
    syncConsolidatedTransactionsForGroup(affectedSharedGroupId);
  }
}

/**
 * Confirms and applies an update from the bank (`bankChangedAt != null`) to the main transaction.
 */
export function applyBankUpdateToTransaction(stagingId: string): void {
  const staging = db
    .select()
    .from(pluggyTransactions)
    .where(eq(pluggyTransactions.id, stagingId))
    .get();
  if (!staging) return;

  const now = Date.now();
  expo.withTransactionSync(() => {
    if (staging.importedTransactionId) {
      const nextStatus = staging.externalStatus === 'PENDING' ? 'pending' : 'paid';
      db.update(transactions)
        .set({
          amount: staging.amount,
          externalStatus: staging.externalStatus,
          status: nextStatus,
          paidAt: nextStatus === 'paid' ? staging.date : null,
          updatedAt: now,
        })
        .where(eq(transactions.id, staging.importedTransactionId))
        .run();
    }

    db.update(pluggyTransactions)
      .set({ bankChangedAt: null, updatedAt: now })
      .where(eq(pluggyTransactions.id, staging.id))
      .run();
  });

  if (staging.importedTransactionId) {
    const updatedTx = db
      .select({ sharedGroupId: transactions.sharedGroupId })
      .from(transactions)
      .where(eq(transactions.id, staging.importedTransactionId))
      .get();
    if (updatedTx?.sharedGroupId) {
      syncConsolidatedTransactionsForGroup(updatedTx.sharedGroupId);
    }
  }
}

/** Ignores the given IDs in batches of 10 items. */
export async function bulkIgnoreStaging(
  stagingIds: string[],
  onProgress?: BulkProgressCallback
): Promise<number> {
  const total = stagingIds.length;
  if (total === 0) return 0;

  onProgress?.(0, total);
  const now = Date.now();

  for (let i = 0; i < total; i += BATCH_SIZE) {
    const chunk = stagingIds.slice(i, i + BATCH_SIZE);
    expo.withTransactionSync(() => {
      db.update(pluggyTransactions)
        .set({
          reviewStatus: 'ignored',
          bankChangedAt: null,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(inArray(pluggyTransactions.id, chunk))
        .run();
    });
    onProgress?.(Math.min(i + chunk.length, total), total);
    await yieldToUi();
  }

  return total;
}

/** Imports a list of staging transactions in batches of 10 items (1 SQLite transaction per batch). */
async function importStagingBatchList(
  rows: PluggyTransaction[],
  bankAccountsMap: Map<string, BankAccount>,
  cardsMap: Map<string, Card>,
  allCats: Category[],
  onProgress?: BulkProgressCallback
): Promise<number> {
  const total = rows.length;
  if (total === 0) return 0;

  onProgress?.(0, total);
  let importedCount = 0;
  const now = Date.now();

  for (let i = 0; i < total; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    const chunkExtIds = chunk.map((r) => r.externalId).filter(Boolean);

    const existingRows =
      chunkExtIds.length > 0
        ? db
            .select({ id: transactions.id, externalId: transactions.externalId })
            .from(transactions)
            .where(inArray(transactions.externalId, chunkExtIds))
            .all()
        : [];

    const existingExtMap = new Map<string, string>();
    for (const r of existingRows) {
      if (r.externalId) existingExtMap.set(r.externalId, r.id);
    }

    expo.withTransactionSync(() => {
      for (const staging of chunk) {
        try {
          importSingleInTransaction(
            staging,
            bankAccountsMap,
            cardsMap,
            allCats,
            existingExtMap,
            now
          );
          importedCount += 1;
        } catch {
        }
      }
    });

    onProgress?.(Math.min(i + chunk.length, total), total);
    await yieldToUi();
  }

  return importedCount;
}

/** Imports the given IDs in batches of 10 items. */
export async function bulkImportStaging(
  stagingIds: string[],
  onProgress?: BulkProgressCallback
): Promise<number> {
  if (stagingIds.length === 0) return 0;

  const rows = db
    .select()
    .from(pluggyTransactions)
    .where(inArray(pluggyTransactions.id, stagingIds))
    .all();

  const bankAccountsMap = new Map(
    db
      .select()
      .from(bankAccounts)
      .all()
      .map((a) => [a.id, a])
  );
  const cardsMap = new Map(
    db
      .select()
      .from(cards)
      .all()
      .map((c) => [c.id, c])
  );
  const allCats = db.select().from(categories).all();

  return importStagingBatchList(rows, bankAccountsMap, cardsMap, allCats, onProgress);
}

/**
 * Imports all "conflict-free" pending transactions in batches of 10 items:
 * - Not an invoice payment (`isInvoicePayment === false`)
 * - No match candidates (`findMatchCandidates().length === 0`)
 * - Bank account already has a mapped target account/card in mimo
 */
export async function bulkImportConflictFree(
  items?: PluggyTransaction[],
  onProgress?: BulkProgressCallback
): Promise<{
  imported: number;
  skipped: number;
}> {
  const list =
    items ??
    db
      .select()
      .from(pluggyTransactions)
      .where(eq(pluggyTransactions.reviewStatus, 'pending'))
      .all();

  const bankAccountsMap = new Map(
    db
      .select()
      .from(bankAccounts)
      .all()
      .map((a) => [a.id, a])
  );
  const cardsMap = new Map(
    db
      .select()
      .from(cards)
      .all()
      .map((c) => [c.id, c])
  );
  const allCats = db.select().from(categories).all();
  const catNameMap = new Map(allCats.map((c) => [c.id, c.name]));

  const candidatePool = db
    .select()
    .from(transactions)
    .where(
      and(
        isNull(transactions.sharedGroupId),
        isNull(transactions.externalId),
        ne(transactions.status, 'cancelled')
      )
    )
    .all();

  const matchContext: MatchContext = { candidatePool, catMap: catNameMap };

  const eligible: PluggyTransaction[] = [];
  let skipped = 0;

  for (const item of list) {
    if (item.reviewStatus !== 'pending') continue;
    const bankAcc = bankAccountsMap.get(item.bankAccountId) ?? null;
    const hasMappedTarget =
      bankAcc?.type === 'CREDIT' ? !!bankAcc.localCardId : !!bankAcc?.localAccountId;

    if (!hasMappedTarget || isInvoicePayment(item)) {
      skipped += 1;
      continue;
    }

    const candidates = findMatchCandidates(item, bankAcc, matchContext);
    if (candidates.length > 0) {
      skipped += 1;
      continue;
    }

    eligible.push(item);
  }

  const imported = await importStagingBatchList(
    eligible,
    bankAccountsMap,
    cardsMap,
    allCats,
    onProgress
  );
  skipped += eligible.length - imported;

  return { imported, skipped };
}
