import { eq, inArray, max } from 'drizzle-orm';
import { db, expo } from 'db/client';
import {
  bankAccounts,
  bankConnections,
  pluggyTransactions,
  settings,
  type BankAccount,
  type BankConnection,
  type PluggyTransaction,
} from 'db/schema';
import { generateId } from 'utils/generateId';
import { mapDtoToStagingValues } from 'utils/pluggy/mappersPluggy';
import type { PluggyTransactionDto } from './types';

/** Tolerance (R$ 0.009) to detect real amount changes while ignoring floating-point noise. */
const AMOUNT_CHANGE_TOLERANCE = 0.009;
const SQLITE_IN_CHUNK_SIZE = 500;

type MappedStagingValues = ReturnType<typeof mapDtoToStagingValues>;

function buildNewStagingRow(
  mapped: MappedStagingValues,
  now: number
): PluggyTransaction {
  return {
    id: generateId(),
    ...mapped,
    reviewStatus: 'pending',
    importedTransactionId: null,
    bankChangedAt: null,
    reviewedAt: null,
    createdAt: now,
  };
}

function buildPendingOrIgnoredPatch(mapped: MappedStagingValues, now: number) {
  return {
    description: mapped.description,
    amount: mapped.amount,
    type: mapped.type,
    date: mapped.date,
    externalStatus: mapped.externalStatus,
    operationType: mapped.operationType,
    category: mapped.category,
    installmentNumber: mapped.installmentNumber,
    totalInstallments: mapped.totalInstallments,
    currency: mapped.currency,
    amountInAccountCurrency: mapped.amountInAccountCurrency,
    updatedAt: now,
  };
}

function buildBankChangedPatch(
  existing: PluggyTransaction,
  mapped: MappedStagingValues,
  now: number
) {
  const statusChanged = existing.externalStatus !== mapped.externalStatus;
  const amountChanged = Math.abs(existing.amount - mapped.amount) > AMOUNT_CHANGE_TOLERANCE;
  if (!statusChanged && !amountChanged) return null;

  return {
    externalStatus: mapped.externalStatus,
    amount: mapped.amount,
    bankChangedAt: now,
    updatedAt: now,
  };
}

function fetchExistingByExternalIds(externalIds: string[]): Map<string, PluggyTransaction> {
  const existingMap = new Map<string, PluggyTransaction>();
  for (let i = 0; i < externalIds.length; i += SQLITE_IN_CHUNK_SIZE) {
    const chunk = externalIds.slice(i, i + SQLITE_IN_CHUNK_SIZE);
    const rows = db
      .select()
      .from(pluggyTransactions)
      .where(inArray(pluggyTransactions.externalId, chunk))
      .all();
    for (const row of rows) {
      existingMap.set(row.externalId, row);
    }
  }
  return existingMap;
}

function applyStagingUpdate(
  existingMap: Map<string, PluggyTransaction>,
  externalId: string,
  existing: PluggyTransaction,
  patch: Partial<PluggyTransaction>
): void {
  db.update(pluggyTransactions)
    .set(patch)
    .where(eq(pluggyTransactions.id, existing.id))
    .run();
  existingMap.set(externalId, { ...existing, ...patch });
}

export function getLastGlobalSyncAt(): number | null {
  const row = db
    .select({ maxSyncAt: max(bankConnections.lastSyncAt) })
    .from(bankConnections)
    .get();
  return row?.maxSyncAt ?? null;
}

export function getSyncSettings() {
  return db.select().from(settings).where(eq(settings.id, 1)).get();
}

export function listAllConnections(): BankConnection[] {
  return db.select().from(bankConnections).all();
}

export function listAllBankAccounts(): BankAccount[] {
  return db.select().from(bankAccounts).all();
}

export function updateAccountLastTxSyncAt(accountId: string, timestamp: number): void {
  db.update(bankAccounts)
    .set({ lastTxSyncAt: timestamp, updatedAt: timestamp })
    .where(eq(bankAccounts.id, accountId))
    .run();
}

export function updateConnectionLastSyncAt(connectionId: string, timestamp: number): void {
  db.update(bankConnections)
    .set({ lastSyncAt: timestamp, updatedAt: timestamp })
    .where(eq(bankConnections.id, connectionId))
    .run();
}

/**
 * Upserts a batch of Pluggy transactions into the `pluggy_transactions` (staging) table,
 * within a single SQLite transaction using an in-memory Map to avoid N+1 SELECTs.
 */
export function upsertStagingBatch(
  dtos: PluggyTransactionDto[],
  bankAccountId: string,
  now: number
): { inserted: number; updated: number } {
  const externalIds = Array.from(
    new Set(dtos.map((d) => d?.id).filter((id): id is string => Boolean(id)))
  );
  if (externalIds.length === 0) return { inserted: 0, updated: 0 };

  let inserted = 0;
  let updated = 0;

  expo.withTransactionSync(() => {
    const existingMap = fetchExistingByExternalIds(externalIds);

    for (const dto of dtos) {
      if (!dto?.id) continue;
      const mapped = mapDtoToStagingValues(dto, bankAccountId, now);
      const existing = existingMap.get(dto.id);

      if (!existing) {
        const newRow = buildNewStagingRow(mapped, now);
        db.insert(pluggyTransactions).values(newRow).run();
        existingMap.set(dto.id, newRow);
        inserted += 1;
        continue;
      }

      const patch =
        existing.reviewStatus === 'pending' || existing.reviewStatus === 'ignored'
          ? buildPendingOrIgnoredPatch(mapped, now)
          : buildBankChangedPatch(existing, mapped, now);

      if (patch) {
        applyStagingUpdate(existingMap, dto.id, existing, patch);
        updated += 1;
      }
    }
  });

  return { inserted, updated };
}
