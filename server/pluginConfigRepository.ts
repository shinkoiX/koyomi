import {database} from './database.js';
import {createLogger} from './logger.js';
import {decryptSecret, encryptSecret, MissingSecretKeyError, type EncryptedSecretRecord} from './secretCrypto.js';

export const rakutenBooksPluginId = 'rakuten-books';

export interface RakutenBooksConfigInput {
  accessKey: string;
  applicationId: string;
}

export interface RakutenBooksConfigStatus {
  accessKeyMasked: string;
  applicationIdMasked: string;
  configured: boolean;
}

interface StoredRakutenBooksConfig {
  accessKey: EncryptedSecretRecord;
  applicationId: EncryptedSecretRecord;
}

const getPluginConfigStatement = database.prepare(`
  SELECT value_json
  FROM app_settings
  WHERE key = ?
`);
const pluginConfigLogger = createLogger({component: 'pluginConfigRepository'});

const upsertPluginConfigStatement = database.prepare(`
  INSERT INTO app_settings (key, value_json, updated_at)
  VALUES (@key, @valueJson, @updatedAt)
  ON CONFLICT(key) DO UPDATE SET
    value_json = excluded.value_json,
    updated_at = excluded.updated_at
`);

export {MissingSecretKeyError};

export function getRakutenBooksConfigStatus(): RakutenBooksConfigStatus {
  const config = readStoredRakutenBooksConfig();

  if (!config) {
    return {
      accessKeyMasked: '',
      applicationIdMasked: '',
      configured: false,
    };
  }

  return {
    accessKeyMasked: 'Configured',
    applicationIdMasked: 'Configured',
    configured: true,
  };
}

export function getRakutenBooksConfig(): RakutenBooksConfigInput | null {
  const config = readStoredRakutenBooksConfig();

  if (!config) {
    return null;
  }

  return {
    accessKey: decryptSecret(config.accessKey),
    applicationId: decryptSecret(config.applicationId),
  };
}

export function updateRakutenBooksConfig(input: RakutenBooksConfigInput): RakutenBooksConfigStatus {
  const normalizedInput = {
    accessKey: input.accessKey.trim(),
    applicationId: input.applicationId.trim(),
  };

  if (!normalizedInput.accessKey || !normalizedInput.applicationId) {
    throw new InvalidPluginConfigError('Application ID and access key are required.');
  }

  const storedConfig: StoredRakutenBooksConfig = {
    accessKey: encryptSecret(normalizedInput.accessKey),
    applicationId: encryptSecret(normalizedInput.applicationId),
  };

  upsertPluginConfigStatement.run({
    key: getPluginConfigKey(rakutenBooksPluginId),
    updatedAt: new Date().toISOString(),
    valueJson: JSON.stringify(storedConfig),
  });

  pluginConfigLogger.info({pluginId: rakutenBooksPluginId}, 'Updated encrypted plugin configuration');

  return getRakutenBooksConfigStatus();
}

export class InvalidPluginConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidPluginConfigError';
  }
}

function readStoredRakutenBooksConfig(): StoredRakutenBooksConfig | null {
  const row = getPluginConfigStatement.get(getPluginConfigKey(rakutenBooksPluginId)) as {value_json: string} | undefined;

  if (!row) {
    return null;
  }

  try {
    const parsedValue = JSON.parse(row.value_json) as Partial<StoredRakutenBooksConfig>;

    if (
      !isEncryptedSecretRecord(parsedValue.applicationId)
      || !isEncryptedSecretRecord(parsedValue.accessKey)
    ) {
      return null;
    }

    return {
      accessKey: parsedValue.accessKey,
      applicationId: parsedValue.applicationId,
    };
  } catch {
    return null;
  }
}

function getPluginConfigKey(pluginId: string) {
  return `plugin_config:${pluginId}`;
}

function isEncryptedSecretRecord(value: unknown): value is EncryptedSecretRecord {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.ciphertext === 'string'
    && typeof record.iv === 'string'
    && typeof record.tag === 'string'
  );
}
