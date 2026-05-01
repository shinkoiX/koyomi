import type {Express} from 'express';

import {getRequestLogger} from '../../logger.js';
import {parseReaderTranslationInput} from '../../translationRequest.js';
import {streamReaderSelectionTranslation} from '../../translationService.js';

export function registerReaderRoutes(app: Express) {
  app.post('/api/reader/translate', (request, response) => {
    const requestLogger = getRequestLogger(response);
    const parsedInput = parseReaderTranslationInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    streamReaderSelectionTranslation(parsedInput.data, response).catch((error) => {
      requestLogger.error({err: error}, 'Failed to stream reader translation');

      if (!response.headersSent) {
        response.status(500).json({error: 'Failed to stream translation.'});
        return;
      }

      response.end();
    });
  });
}
