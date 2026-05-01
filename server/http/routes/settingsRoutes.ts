import type {Express} from 'express';

import {
  getReaderCacheSettings,
  updateReaderCacheSettings,
} from '../../settings/readerCacheSettingsRepository.js';
import {
  getReaderSelectionMenuSettings,
  updateReaderSelectionMenuSettings,
} from '../../settings/readerSelectionMenuSettingsRepository.js';
import {
  getPluginSettings,
  updatePluginSettings,
} from '../../settings/pluginSettingsRepository.js';
import {getRequestLogger} from '../../logger.js';
import {
  getRakutenBooksConfigStatus,
  InvalidPluginConfigError,
  MissingSecretKeyError,
  rakutenBooksPluginId,
  updateRakutenBooksConfig,
} from '../../settings/pluginConfigRepository.js';
import {listPluginDescriptors} from '../../pluginRegistry.js';
import {
  getTranslationSettingsStatus,
  InvalidTranslationSettingsError,
  MissingSecretKeyError as MissingTranslationSecretKeyError,
  updateTranslationSettings,
} from '../../settings/translationSettingsRepository.js';
import {
  parsePluginSettingsInput,
  parseRakutenBooksConfigInput,
  parseReaderCacheSettingsInput,
  parseReaderSelectionMenuSettingsInput,
} from '../settingsRequestParsers.js';
import {parseTranslationSettingsInput} from '../../translationRequest.js';

export function registerSettingsRoutes(app: Express) {
  app.get('/api/settings/reader-cache', (_request, response) => {
    response.json(getReaderCacheSettings());
  });

  app.put('/api/settings/reader-cache', (request, response) => {
    const parsedInput = parseReaderCacheSettingsInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    response.json(updateReaderCacheSettings(parsedInput.data));
  });

  app.get('/api/settings/reader-selection-menu', (_request, response) => {
    response.json(getReaderSelectionMenuSettings());
  });

  app.put('/api/settings/reader-selection-menu', (request, response) => {
    const parsedInput = parseReaderSelectionMenuSettingsInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    response.json(updateReaderSelectionMenuSettings(parsedInput.data));
  });

  app.get('/api/settings/translation', (_request, response) => {
    response.json(getTranslationSettingsStatus());
  });

  app.put('/api/settings/translation', (request, response) => {
    const requestLogger = getRequestLogger(response);
    const parsedInput = parseTranslationSettingsInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      response.json(updateTranslationSettings(parsedInput.data));
    } catch (error) {
      if (error instanceof InvalidTranslationSettingsError || error instanceof MissingTranslationSecretKeyError) {
        response.status(400).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to update translation settings');
      response.status(500).json({error: 'Failed to update translation settings.'});
    }
  });

  app.get('/api/settings/plugins', (_request, response) => {
    const settings = getPluginSettings();

    response.json({
      enabledPluginIds: settings.enabledPluginIds,
      plugins: listPluginDescriptors(settings),
    });
  });

  app.put('/api/settings/plugins', (request, response) => {
    const parsedInput = parsePluginSettingsInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    const settings = updatePluginSettings(parsedInput.data);

    response.json({
      enabledPluginIds: settings.enabledPluginIds,
      plugins: listPluginDescriptors(settings),
    });
  });

  app.get('/api/settings/plugins/:pluginId/config', (request, response) => {
    if (request.params.pluginId !== rakutenBooksPluginId) {
      response.status(404).json({error: 'Plugin config not found.'});
      return;
    }

    response.json(getRakutenBooksConfigStatus());
  });

  app.put('/api/settings/plugins/:pluginId/config', (request, response) => {
    const requestLogger = getRequestLogger(response).child({pluginId: request.params.pluginId});

    if (request.params.pluginId !== rakutenBooksPluginId) {
      response.status(404).json({error: 'Plugin config not found.'});
      return;
    }

    const parsedInput = parseRakutenBooksConfigInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      response.json(updateRakutenBooksConfig(parsedInput.data));
    } catch (error) {
      if (error instanceof InvalidPluginConfigError || error instanceof MissingSecretKeyError) {
        response.status(400).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to update plugin config');
      response.status(500).json({error: 'Failed to update plugin config.'});
    }
  });
}
