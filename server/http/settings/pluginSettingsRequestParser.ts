import type {PluginSettingsRecord} from '../../types.js';
import {isRequestRecord} from './settingsRequestParserUtils.js';

export function parsePluginSettingsInput(body: unknown):
  | {success: true; data: PluginSettingsRecord}
  | {success: false; error: string} {
  if (!isRequestRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (!Array.isArray(body.enabledPluginIds)) {
    return {success: false, error: 'Enabled plugin IDs must be an array.'};
  }

  if (body.enabledPluginIds.some((pluginId) => typeof pluginId !== 'string')) {
    return {success: false, error: 'Enabled plugin IDs must be strings.'};
  }

  return {success: true, data: {enabledPluginIds: body.enabledPluginIds}};
}
