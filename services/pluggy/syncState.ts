import type { SyncSummary } from 'types/pluggy';

export interface SyncStateSnapshot {
  syncing: boolean;
  lastSummary: SyncSummary | null;
  lastError: string | null;
}

export type SyncListener = (state: SyncStateSnapshot) => void;

let isSyncing = false;
let lastSummary: SyncSummary | null = null;
let lastError: string | null = null;
const listeners = new Set<SyncListener>();

function emit(): void {
  const snapshot: SyncStateSnapshot = { syncing: isSyncing, lastSummary, lastError };
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch (error) {
      if (__DEV__) {
        console.warn('[Pluggy Sync] Erro ao notificar listener de sincronização:', error);
      }
    }
  });
}

export function subscribeSyncState(listener: SyncListener): () => void {
  listeners.add(listener);
  listener({ syncing: isSyncing, lastSummary, lastError });
  return () => {
    listeners.delete(listener);
  };
}

export function getSyncState(): SyncStateSnapshot {
  return { syncing: isSyncing, lastSummary, lastError };
}

export function markSyncStarted(): void {
  isSyncing = true;
  lastError = null;
  emit();
}

export function markSyncSucceeded(summary: SyncSummary): void {
  lastSummary = summary;
}

export function markSyncFailed(message: string): void {
  lastError = message;
}

export function markSyncFinished(): void {
  isSyncing = false;
  emit();
}
