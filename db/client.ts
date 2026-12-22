import * as SQLite from 'expo-sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { ExpoSQLitePreparedQuery } from 'drizzle-orm/expo-sqlite/session';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const proto = ExpoSQLitePreparedQuery.prototype as any;

(['run', 'all', 'get', 'values'] as const).forEach((method) => {
  const original = proto[method];
  proto[method] = function (this: ExpoSQLitePreparedQuery<unknown>, pv?: unknown) {
    try {
      return original.call(this, pv);
    } finally {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (this as any).stmt?.finalizeSync?.();
      } catch (_) {
      }
    }
  };
});

export const expo = SQLite.openDatabaseSync('db.db');

export const db = drizzle(expo);
