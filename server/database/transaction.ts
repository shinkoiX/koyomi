import type Database from 'better-sqlite3';

export function runInDatabaseTransaction<TResult>(
  database: Database.Database,
  operation: () => TResult,
) {
  return database.transaction(operation)();
}
