export enum TransactionSourceEnum {
  Manual = 'manual',
  Pluggy = 'pluggy',
}

export enum PluggyReviewStatusEnum {
  Pending = 'pending',
  Imported = 'imported',
  Linked = 'linked',
  Ignored = 'ignored',
}

export enum PluggyBankAccountTypeEnum {
  Checking = 'CHECKING',
  Savings = 'SAVINGS',
  Credit = 'CREDIT',
}

export type {
  BankConnection,
  NewBankConnection,
  BankAccount,
  NewBankAccount,
  PluggyTransaction,
  NewPluggyTransaction,
  TransactionSource,
  PluggyReviewStatus,
  PluggyBankAccountType,
  PluggyImportWindow as PluggyImportWindowDays,
} from 'db/schema';

export interface SyncSummary {
  skipped: boolean;
  connectionsCount: number;
  accountsSynced: number;
  insertedPending: number;
  updatedExisting: number;
  needsActionCount: number;
  finishedAt: number;
}

export interface SyncOptions {
  /** If false, respects the 15-min throttle since the last sync. Default: false */
  force?: boolean;
  /** When true, forces fetching the full window (30/60/90 days) even on previously synced accounts. */
  forceFullWindow?: boolean;
  /** When true (e.g., user already has the pluggyInbox screen open), suppresses the local notification. */
  suppressNotification?: boolean;
}
