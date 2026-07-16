import fs from 'node:fs';
import path from 'node:path';

import Database from 'better-sqlite3';

import {createLogger} from '../logger.js';
import {runDatabaseMigrations} from './migrations.js';
import {createDatabaseSchema} from './schema.js';

const databaseLogger = createLogger({component: 'database'});

export function initializeDatabase(databasePath: string) {
  databaseLogger.info({databasePath}, 'Initializing database');

  try {
    fs.mkdirSync(path.dirname(databasePath), {recursive: true});

    const database = new Database(databasePath);
    database.pragma('foreign_keys = ON');
    createDatabaseSchema(database);
    const migrationReport = runDatabaseMigrations(database);

    databaseLogger.info({databasePath, ...migrationReport}, 'Database initialized');

    return database;
  } catch (error) {
    databaseLogger.error({databasePath, err: error}, 'Failed to initialize database');
    throw error;
  }
}
