import {database} from '../database.js';

const getAppSettingStatement = database.prepare(`
  SELECT value_json
  FROM app_settings
  WHERE key = ?
`);

const upsertAppSettingStatement = database.prepare(`
  INSERT INTO app_settings (key, value_json, updated_at)
  VALUES (@key, @valueJson, @updatedAt)
  ON CONFLICT(key) DO UPDATE SET
    value_json = excluded.value_json,
    updated_at = excluded.updated_at
`);

export function getAppSettingJson<T>(key: string): T | null {
  const row = getAppSettingStatement.get(key) as {value_json: string} | undefined;

  if (!row) {
    return null;
  }

  try {
    return JSON.parse(row.value_json) as T;
  } catch {
    return null;
  }
}

export function upsertAppSettingJson(key: string, value: unknown) {
  upsertAppSettingStatement.run({
    key,
    updatedAt: new Date().toISOString(),
    valueJson: JSON.stringify(value),
  });
}
