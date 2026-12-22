import { backupDatabaseSync, openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

const PRE_MIGRATION_BACKUP_NAME = 'db.pre-migration.db';

interface MigrationJournalEntry {
  idx: number;
  when: number;
  tag: string;
  breakpoints: boolean;
}

interface MigrationData {
  journal: { entries: MigrationJournalEntry[] };
  migrations: Record<string, string>;
}

/**
 * Runs migrations using expo.execSync instead of Drizzle's session.run().
 *
 * Why this exists:
 * Drizzle's ExpoSQLitePreparedQuery.run() calls prepareSync() without finalizing the
 * statement afterward. When SQLite receives empty or comment-only SQL, it
 * returns SQLITE_OK with sqlite3_stmt* = NULL. The new-architecture expo-sqlite
 * does not check this case and calls clear_bindings(NULL) → SIGSEGV.
 *
 * expo.execSync() uses sqlite3_exec() internally, which does not create prepared
 * statements and handles empty/comment-only SQL safely.
 */
export function runMigrationsSync(expo: SQLiteDatabase, data: MigrationData): void {
  expo.execSync(`
    CREATE TABLE IF NOT EXISTS __drizzle_migrations (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      hash text    NOT NULL,
      created_at numeric
    )
  `);

  const last = expo.getFirstSync<{ created_at: number }>(
    `SELECT created_at FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1`
  );
  const lastWhen: number = last?.created_at ?? 0;

  const pending = data.journal.entries.filter((entry) => entry.when > lastWhen);
  if (pending.length === 0) return;

  if (lastWhen > 0) {
    try {
      const backupDb = openDatabaseSync(PRE_MIGRATION_BACKUP_NAME);
      try {
        backupDatabaseSync({ sourceDatabase: expo, destDatabase: backupDb });
      } finally {
        backupDb.closeSync();
      }
    } catch (e) {
      console.warn('[migrations] Backup pré-migration falhou:', e);
    }
  }

  expo.withTransactionSync(() => {
    for (const entry of pending) {
      const key = `m${String(entry.idx).padStart(4, '0')}`;
      const rawSql = (data.migrations as Record<string, string>)[key];
      if (!rawSql) throw new Error(`Migration não encontrada: ${entry.tag}`);

      const statements = rawSql
        .split('-->statement-breakpoint')
        .map((s) => s.trim())
        .filter((s) => {
          if (!s) return false;
          const withoutComments = s
            .split('\n')
            .filter((line) => !line.trimStart().startsWith('--'))
            .join('\n')
            .trim();
          return withoutComments.length > 0;
        });

      for (const stmt of statements) {
        try {
          expo.execSync(stmt);
        } catch (e) {
          const isAddColumn = /^\s*ALTER\s+TABLE\s+\S+\s+ADD(\s+COLUMN)?\s/i.test(stmt);
          const isDuplicate = e instanceof Error && /duplicate column name/i.test(e.message);
          if (isAddColumn && isDuplicate) continue;
          throw new Error(
            `Migration ${entry.tag} falhou: ${e instanceof Error ? e.message : String(e)}`
          );
        }
      }

      expo.execSync(
        `INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('', ${entry.when})`
      );
    }
  });
}
