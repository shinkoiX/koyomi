import type {Express} from 'express';

import {
  deleteShelfReaderAppearanceSettings,
  getReaderAppearanceSettings,
  getShelfReaderAppearanceSettings,
  updateReaderAppearanceSettings,
  updateShelfReaderAppearanceSettings,
} from '../../settings/readerAppearanceSettingsRepository.js';
import {
  deleteShelfMangaReaderAppearanceSettings,
  getMangaReaderAppearanceSettings,
  getShelfMangaReaderAppearanceSettings,
  updateMangaReaderAppearanceSettings,
  updateShelfMangaReaderAppearanceSettings,
} from '../../settings/mangaReaderAppearanceSettingsRepository.js';
import {getShelfById} from '../../library/shelfRepository.js';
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
  InvalidPluginConfigError,
} from '../../plugins/pluginContracts.js';
import {MissingSecretKeyError} from '../../settings/secretCrypto.js';
import {getPluginById, listPluginDescriptors} from '../../pluginRegistry.js';
import {
  getTranslationSettingsStatus,
  InvalidTranslationSettingsError,
  MissingSecretKeyError as MissingTranslationSecretKeyError,
  updateTranslationSettings,
} from '../../settings/translationSettingsRepository.js';
import {
  parseMangaReaderAppearanceSettingsInput,
  parseReaderAppearanceSettingsInput,
  parsePluginSettingsInput,
  parseReaderCacheSettingsInput,
  parseReaderSelectionMenuSettingsInput,
} from '../settingsRequestParsers.js';
import {parseTranslationSettingsInput} from '../../translationRequest.js';

export function registerSettingsRoutes(app: Express) {
  app.get('/api/settings/reader-appearance', (_request, response) => {
    response.json(getReaderAppearanceSettings());
  });

  app.put('/api/settings/reader-appearance', (request, response) => {
    const parsedInput = parseReaderAppearanceSettingsInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    response.json(updateReaderAppearanceSettings(parsedInput.data));
  });

  app.get('/api/settings/reader-appearance/shelves/:shelfId', (request, response) => {
    if (!getShelfById(request.params.shelfId)) {
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    response.json(getShelfReaderAppearanceSettings(request.params.shelfId));
  });

  app.put('/api/settings/reader-appearance/shelves/:shelfId', (request, response) => {
    if (!getShelfById(request.params.shelfId)) {
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    const parsedInput = parseReaderAppearanceSettingsInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    response.json(updateShelfReaderAppearanceSettings(request.params.shelfId, parsedInput.data));
  });

  app.delete('/api/settings/reader-appearance/shelves/:shelfId', (request, response) => {
    if (!getShelfById(request.params.shelfId)) {
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    deleteShelfReaderAppearanceSettings(request.params.shelfId);
    response.status(204).end();
  });

  app.get('/api/settings/manga-reader-appearance', (_request, response) => {
    response.json(getMangaReaderAppearanceSettings());
  });

  app.put('/api/settings/manga-reader-appearance', (request, response) => {
    const parsedInput = parseMangaReaderAppearanceSettingsInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    response.json(updateMangaReaderAppearanceSettings(parsedInput.data));
  });

  app.get('/api/settings/manga-reader-appearance/shelves/:shelfId', (request, response) => {
    if (!getShelfById(request.params.shelfId)) {
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    response.json(getShelfMangaReaderAppearanceSettings(request.params.shelfId));
  });

  app.put('/api/settings/manga-reader-appearance/shelves/:shelfId', (request, response) => {
    if (!getShelfById(request.params.shelfId)) {
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    const parsedInput = parseMangaReaderAppearanceSettingsInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    response.json(updateShelfMangaReaderAppearanceSettings(request.params.shelfId, parsedInput.data));
  });

  app.delete('/api/settings/manga-reader-appearance/shelves/:shelfId', (request, response) => {
    if (!getShelfById(request.params.shelfId)) {
      response.status(404).json({error: 'Shelf not found.'});
      return;
    }

    deleteShelfMangaReaderAppearanceSettings(request.params.shelfId);
    response.status(204).end();
  });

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
    const plugin = getPluginById(request.params.pluginId);

    if (!plugin?.config) {
      response.status(404).json({error: 'Plugin config not found.'});
      return;
    }

    response.json(plugin.config.getStatus());
  });

  app.put('/api/settings/plugins/:pluginId/config', (request, response) => {
    const requestLogger = getRequestLogger(response).child({pluginId: request.params.pluginId});

    const plugin = getPluginById(request.params.pluginId);

    if (!plugin?.config) {
      response.status(404).json({error: 'Plugin config not found.'});
      return;
    }

    const parsedInput = plugin.config.parseInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      response.json(plugin.config.update(parsedInput.data));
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
