import type {Express} from 'express';

import {getRequestLogger} from '../../logger.js';
import {InvalidSubscriptionTrackingError} from '../../plugins/pluginContracts.js';
import {
  TrackingPluginNotFoundError,
  TrackingSubscriptionNotFoundError,
  TrackingDownloadNotSupportedError,
  InvalidTrackingSubscriptionError,
  UnsupportedTrackingShelfError,
  createTrackingSubscriptionDownloadJob,
  createTrackingSubscription,
  deleteTrackingSubscription,
  getTrackingSettings,
  getTrackingSubscriptionDownloadJob,
  listTrackingSubscriptions,
  updateTrackingSettings,
  updateTrackingSubscription,
} from '../../tracking/trackingService.js';
import {
  parseCreateTrackingSubscriptionInput,
  parseUpdateTrackingSubscriptionInput,
} from '../trackingRequestParsers.js';

export function registerPluginRoutes(app: Express) {
  app.get('/api/plugins/:pluginId/tracking/settings', (request, response) => {
    const requestLogger = getRequestLogger(response).child({pluginId: request.params.pluginId});

    try {
      response.json(getTrackingSettings(request.params.pluginId));
    } catch (error) {
      if (error instanceof TrackingPluginNotFoundError || error instanceof TrackingDownloadNotSupportedError) {
        requestLogger.warn('Tracking settings target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to load tracking settings');
      response.status(500).json({error: 'Failed to load tracking settings.'});
    }
  });

  app.put('/api/plugins/:pluginId/tracking/settings', (request, response) => {
    const requestLogger = getRequestLogger(response).child({pluginId: request.params.pluginId});

    try {
      response.json(updateTrackingSettings(request.params.pluginId, request.body));
    } catch (error) {
      if (error instanceof InvalidTrackingSubscriptionError) {
        requestLogger.warn({err: error}, 'Rejected tracking settings update');
        response.status(400).json({error: error.message});
        return;
      }

      if (error instanceof TrackingPluginNotFoundError || error instanceof TrackingDownloadNotSupportedError) {
        requestLogger.warn('Tracking settings target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to update tracking settings');
      response.status(500).json({error: 'Failed to update tracking settings.'});
    }
  });

  app.get('/api/plugins/:pluginId/tracking', (request, response) => {
    const requestLogger = getRequestLogger(response).child({pluginId: request.params.pluginId});

    try {
      response.json(listTrackingSubscriptions(request.params.pluginId));
    } catch (error) {
      if (error instanceof TrackingPluginNotFoundError) {
        requestLogger.warn('Tracking plugin not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to list tracking subscriptions');
      response.status(500).json({error: 'Failed to load tracking subscriptions.'});
    }
  });

  app.post('/api/plugins/:pluginId/tracking/subscriptions', async (request, response) => {
    const requestLogger = getRequestLogger(response).child({pluginId: request.params.pluginId});
    const parsedInput = parseCreateTrackingSubscriptionInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      response.status(201).json(await createTrackingSubscription(request.params.pluginId, parsedInput.data));
    } catch (error) {
      if (
        error instanceof InvalidSubscriptionTrackingError ||
        error instanceof UnsupportedTrackingShelfError
      ) {
        requestLogger.warn({err: error, shelfId: parsedInput.data.shelfId}, 'Rejected tracking subscription create');
        response.status(400).json({error: error.message});
        return;
      }

      if (error instanceof TrackingPluginNotFoundError) {
        requestLogger.warn('Tracking plugin not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error, shelfId: parsedInput.data.shelfId}, 'Failed to create tracking subscription');
      response.status(500).json({error: 'Failed to create tracking subscription.'});
    }
  });

  app.patch('/api/plugins/:pluginId/tracking/subscriptions/:subscriptionId', (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      pluginId: request.params.pluginId,
      subscriptionId: request.params.subscriptionId,
    });
    const parsedInput = parseUpdateTrackingSubscriptionInput(request.body);

    if (parsedInput.success === false) {
      response.status(400).json({error: parsedInput.error});
      return;
    }

    try {
      response.json(updateTrackingSubscription(
        request.params.pluginId,
        request.params.subscriptionId,
        parsedInput.data,
      ));
    } catch (error) {
      if (error instanceof TrackingPluginNotFoundError || error instanceof TrackingSubscriptionNotFoundError) {
        requestLogger.warn('Tracking subscription update target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to update tracking subscription');
      response.status(500).json({error: 'Failed to update tracking subscription.'});
    }
  });

  app.delete('/api/plugins/:pluginId/tracking/subscriptions/:subscriptionId', (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      pluginId: request.params.pluginId,
      subscriptionId: request.params.subscriptionId,
    });

    try {
      deleteTrackingSubscription(request.params.pluginId, request.params.subscriptionId);
      response.status(204).send();
    } catch (error) {
      if (error instanceof TrackingPluginNotFoundError || error instanceof TrackingSubscriptionNotFoundError) {
        requestLogger.warn('Tracking subscription delete target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to delete tracking subscription');
      response.status(500).json({error: 'Failed to delete tracking subscription.'});
    }
  });

  app.post('/api/plugins/:pluginId/tracking/subscriptions/:subscriptionId/download', (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      pluginId: request.params.pluginId,
      subscriptionId: request.params.subscriptionId,
    });

    try {
      response.status(202).json(createTrackingSubscriptionDownloadJob(
        request.params.pluginId,
        request.params.subscriptionId,
      ));
    } catch (error) {
      if (
        error instanceof TrackingPluginNotFoundError ||
        error instanceof TrackingSubscriptionNotFoundError ||
        error instanceof TrackingDownloadNotSupportedError
      ) {
        requestLogger.warn('Tracking download target not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to start tracking download');
      response.status(500).json({error: 'Failed to start tracking download.'});
    }
  });

  app.get('/api/plugins/:pluginId/tracking/download-jobs/:jobId', (request, response) => {
    const requestLogger = getRequestLogger(response).child({
      jobId: request.params.jobId,
      pluginId: request.params.pluginId,
    });

    try {
      const job = getTrackingSubscriptionDownloadJob(request.params.pluginId, request.params.jobId);

      if (!job) {
        response.status(404).json({error: 'Tracking download job not found.'});
        return;
      }

      response.json({job});
    } catch (error) {
      if (error instanceof TrackingPluginNotFoundError) {
        requestLogger.warn('Tracking download job plugin not found');
        response.status(404).json({error: error.message});
        return;
      }

      requestLogger.error({err: error}, 'Failed to load tracking download job');
      response.status(500).json({error: 'Failed to load tracking download job.'});
    }
  });
}
