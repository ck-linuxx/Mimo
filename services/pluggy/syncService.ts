import type { BankAccount } from 'db/schema';
import { fetchAllTransactions, type ListTransactionsParams } from './api';
import { itemNeedsExternalAction, refreshConnections } from './connections';
import { hasCredentials } from './credentials';
import { notifyNewPendingTransactions } from './notifications';
import {
  getLastGlobalSyncAt,
  getSyncSettings,
  listAllBankAccounts,
  listAllConnections,
  updateAccountLastTxSyncAt,
  updateConnectionLastSyncAt,
  upsertStagingBatch,
} from './syncRepository';
import {
  getSyncState,
  markSyncFailed,
  markSyncFinished,
  markSyncStarted,
  markSyncSucceeded,
  subscribeSyncState,
} from './syncState';
import type { SyncOptions, SyncSummary } from 'types/pluggy';

const DAY_MS = 24 * 60 * 60 * 1000;
const RECHECK_WINDOW_DAYS = 7;
const DEFAULT_IMPORT_WINDOW_DAYS = 30;
export const MIN_AUTO_SYNC_INTERVAL_MS = 15 * 60 * 1000;

export { getLastGlobalSyncAt, getSyncState, subscribeSyncState };
export type { SyncOptions, SyncSummary };

let syncLock = false;

function createSkippedSummary(): SyncSummary {
  return {
    skipped: true,
    connectionsCount: 0,
    accountsSynced: 0,
    insertedPending: 0,
    updatedExisting: 0,
    needsActionCount: 0,
    finishedAt: Date.now(),
  };
}

function formatDateYMD(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveImportWindowDays(configuredDays: number | null | undefined): number {
  return configuredDays === 60 || configuredDays === 90
    ? configuredDays
    : DEFAULT_IMPORT_WINDOW_DAYS;
}

function groupAccountsByConnection(accounts: BankAccount[]): Map<string, BankAccount[]> {
  const map = new Map<string, BankAccount[]>();
  for (const account of accounts) {
    const list = map.get(account.connectionId);
    if (list) {
      list.push(account);
    } else {
      map.set(account.connectionId, [account]);
    }
  }
  return map;
}

async function syncSingleBankAccount(
  account: BankAccount,
  windowDays: number,
  forceFullWindow: boolean
): Promise<{ inserted: number; updated: number; wasInitialSync: boolean }> {
  const now = Date.now();
  const lastTxSyncAt = account.lastTxSyncAt;
  const wasInitialSync = lastTxSyncAt == null;
  let inserted = 0;
  let updated = 0;

  const syncWindow = async (params: ListTransactionsParams) => {
    await fetchAllTransactions(params, (page) => {
      const res = upsertStagingBatch(page, account.id, now);
      inserted += res.inserted;
      updated += res.updated;
    });
  };

  if (lastTxSyncAt == null || forceFullWindow) {
    const dateFrom = formatDateYMD(now - windowDays * DAY_MS);
    await syncWindow({ accountId: account.pluggyAccountId, dateFrom });
  } else {
    const createdAtFrom = new Date(lastTxSyncAt - DAY_MS).toISOString();
    await syncWindow({ accountId: account.pluggyAccountId, createdAtFrom });

    const recentDateFrom = formatDateYMD(now - RECHECK_WINDOW_DAYS * DAY_MS);
    await syncWindow({ accountId: account.pluggyAccountId, dateFrom: recentDateFrom });
  }

  updateAccountLastTxSyncAt(account.id, now);

  return { inserted, updated, wasInitialSync };
}

/**
 * Syncs all Pluggy connections and accounts into the staging table (`pluggy_transactions`).
 */
export async function syncAllPluggyData(options: SyncOptions = {}): Promise<SyncSummary> {
  const { force = false, forceFullWindow = false, suppressNotification = false } = options;

  if (syncLock) {
    return createSkippedSummary();
  }

  syncLock = true;
  let syncStarted = false;

  try {
    if (!(await hasCredentials())) {
      return createSkippedSummary();
    }

    const prefs = getSyncSettings();
    if (!force && prefs && !prefs.pluggyAutoSync) {
      return createSkippedSummary();
    }

    const lastSync = getLastGlobalSyncAt();
    if (!force && lastSync && Date.now() - lastSync < MIN_AUTO_SYNC_INTERVAL_MS) {
      return createSkippedSummary();
    }

    const windowDays = resolveImportWindowDays(prefs?.pluggyImportWindowDays);

    syncStarted = true;
    markSyncStarted();

    const refreshRes = await refreshConnections();
    const allConnections = listAllConnections();
    const accountsByConnection = groupAccountsByConnection(listAllBankAccounts());

    let accountsSynced = 0;
    let insertedPending = 0;
    let updatedExisting = 0;
    let notifyEligibleInserted = 0;
    let firstError: unknown = null;
    const now = Date.now();

    for (const conn of allConnections) {
      if (itemNeedsExternalAction(conn.status)) {
        continue;
      }

      const connAccounts = accountsByConnection.get(conn.id) ?? [];
      let connectionFailed = false;

      for (const acc of connAccounts) {
        try {
          const res = await syncSingleBankAccount(acc, windowDays, forceFullWindow);
          accountsSynced += 1;
          insertedPending += res.inserted;
          updatedExisting += res.updated;
          if (!res.wasInitialSync) {
            notifyEligibleInserted += res.inserted;
          }
        } catch (err) {
          connectionFailed = true;
          firstError ??= err;
        }
      }

      if (!connectionFailed) {
        updateConnectionLastSyncAt(conn.id, now);
      }
    }

    if (!suppressNotification && notifyEligibleInserted > 0) {
      await notifyNewPendingTransactions(notifyEligibleInserted);
    }

    if (firstError) {
      throw firstError;
    }

    const summary: SyncSummary = {
      skipped: false,
      connectionsCount: refreshRes.connections,
      accountsSynced,
      insertedPending,
      updatedExisting,
      needsActionCount: refreshRes.needsAction,
      finishedAt: Date.now(),
    };

    markSyncSucceeded(summary);
    return summary;
  } catch (e) {
    markSyncFailed(e instanceof Error ? e.message : 'Erro ao sincronizar com a Pluggy.');
    throw e;
  } finally {
    syncLock = false;
    if (syncStarted) {
      markSyncFinished();
    }
  }
}
