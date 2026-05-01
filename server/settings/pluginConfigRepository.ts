import {createLogger} from '../logger.js';
import {getAppSettingJson, upsertAppSettingJson} from './appSettingsStore.js';
import {
  decryptSecret,
  encryptSecret,
  isEncryptedSecretRecord,
  MissingSecretKeyError,
  type EncryptedSecretRecord,
} from './secretCrypto.js';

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

const pluginConfigLogger = createLogger({component: 'pluginConfigRepository'});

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

  upsertAppSettingJson(getPluginConfigKey(rakutenBooksPluginId), storedConfig);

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
