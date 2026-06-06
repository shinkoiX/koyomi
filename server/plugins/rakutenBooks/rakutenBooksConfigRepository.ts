import {createLogger} from '../../logger.js';
import {
  InvalidPluginConfigError,
  type PluginParseResult,
} from '../pluginContracts.js';
import type {PluginConfigStatusRecord} from '../../types.js';
import {getAppSettingJson, upsertAppSettingJson} from '../../settings/appSettingsStore.js';
import {
  decryptSecret,
  encryptSecret,
  isEncryptedSecretRecord,
  MissingSecretKeyError,
  type EncryptedSecretRecord,
} from '../../settings/secretCrypto.js';
import type {RakutenBooksConfig} from './rakutenBooksTypes.js';

export const rakutenBooksPluginId = 'rakuten-books';

export interface RakutenBooksConfigInput {
  accessKey?: string;
  applicationId?: string;
}

export interface RakutenBooksConfigStatus extends PluginConfigStatusRecord {
  accessKeyMasked: string;
  applicationIdMasked: string;
  configured: boolean;
}

interface StoredRakutenBooksConfig {
  accessKey: EncryptedSecretRecord;
  applicationId: EncryptedSecretRecord;
}

const pluginConfigLogger = createLogger({component: 'pluginConfigRepository'});

export {MissingSecretKeyError};

export function parseRakutenBooksConfigInput(body: unknown): PluginParseResult<RakutenBooksConfigInput> {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const applicationId = typeof body.applicationId === 'string' ? body.applicationId.trim() : '';
  const accessKey = typeof body.accessKey === 'string' ? body.accessKey.trim() : '';
  const currentConfig = readStoredRakutenBooksConfig();

  if ((!applicationId || !accessKey) && !currentConfig) {
    return {success: false, error: 'Application ID and access key are required.'};
  }

  return {
    success: true,
    data: {
      accessKey,
      applicationId,
    },
  };
}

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

export function getRakutenBooksConfig(): RakutenBooksConfig | null {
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
  const currentConfig = readStoredRakutenBooksConfig();
  const normalizedInput = {
    accessKey: input.accessKey?.trim(),
    applicationId: input.applicationId?.trim(),
  };

  if ((!normalizedInput.accessKey || !normalizedInput.applicationId) && !currentConfig) {
    throw new InvalidPluginConfigError('Application ID and access key are required.');
  }

  const storedConfig: StoredRakutenBooksConfig = {
    accessKey: normalizedInput.accessKey ? encryptSecret(normalizedInput.accessKey) : currentConfig!.accessKey,
    applicationId: normalizedInput.applicationId ? encryptSecret(normalizedInput.applicationId) : currentConfig!.applicationId,
  };

  upsertAppSettingJson(getPluginConfigKey(rakutenBooksPluginId), storedConfig);

  pluginConfigLogger.info({pluginId: rakutenBooksPluginId}, 'Updated encrypted plugin configuration');

  return getRakutenBooksConfigStatus();
}

function readStoredRakutenBooksConfig(): StoredRakutenBooksConfig | null {
  const parsedValue = getAppSettingJson<Partial<StoredRakutenBooksConfig>>(
    getPluginConfigKey(rakutenBooksPluginId),
  );

  if (!parsedValue) {
    return null;
  }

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
}

function getPluginConfigKey(pluginId: string) {
  return `plugin_config:${pluginId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
