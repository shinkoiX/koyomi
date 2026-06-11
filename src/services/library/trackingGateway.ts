import type {
  CreateTrackingSubscriptionRequest,
  TrackingDownloadJobPayload,
  TrackingSettings,
  TrackingSubscription,
  TrackingSubscriptionsPayload,
  UpdateTrackingSubscriptionRequest,
} from '@/features/library/models/types';
import {apiRequest} from '@/services/http/apiClient';

export interface TrackingGateway {
  createTrackingSubscription(
    pluginId: string,
    input: CreateTrackingSubscriptionRequest,
  ): Promise<TrackingSubscription>;
  deleteTrackingSubscription(pluginId: string, subscriptionId: string): Promise<void>;
  getPluginTracking(pluginId: string): Promise<TrackingSubscriptionsPayload>;
  getPluginTrackingSettings(pluginId: string): Promise<TrackingSettings>;
  getTrackingDownloadJob(pluginId: string, jobId: string): Promise<TrackingDownloadJobPayload>;
  startTrackingDownload(pluginId: string, subscriptionId: string): Promise<TrackingDownloadJobPayload>;
  updatePluginTrackingSettings(pluginId: string, input: TrackingSettings): Promise<TrackingSettings>;
  updateTrackingSubscription(
    pluginId: string,
    subscriptionId: string,
    input: UpdateTrackingSubscriptionRequest,
  ): Promise<TrackingSubscription>;
}

export const trackingGateway: TrackingGateway = {
  async createTrackingSubscription(pluginId, input) {
    return apiRequest<TrackingSubscription>(`/api/plugins/${pluginId}/tracking/subscriptions`, {
      body: JSON.stringify(input),
      method: 'POST',
    });
  },

  async deleteTrackingSubscription(pluginId, subscriptionId) {
    await apiRequest(`/api/plugins/${pluginId}/tracking/subscriptions/${subscriptionId}`, {
      method: 'DELETE',
    });
  },

  async getPluginTracking(pluginId) {
    return apiRequest<TrackingSubscriptionsPayload>(`/api/plugins/${pluginId}/tracking`);
  },

  async getPluginTrackingSettings(pluginId) {
    return apiRequest<TrackingSettings>(`/api/plugins/${pluginId}/tracking/settings`);
  },

  async getTrackingDownloadJob(pluginId, jobId) {
    return apiRequest<TrackingDownloadJobPayload>(`/api/plugins/${pluginId}/tracking/download-jobs/${jobId}`);
  },

  async startTrackingDownload(pluginId, subscriptionId) {
    return apiRequest<TrackingDownloadJobPayload>(
      `/api/plugins/${pluginId}/tracking/subscriptions/${subscriptionId}/download`,
      {method: 'POST'},
    );
  },

  async updatePluginTrackingSettings(pluginId, input) {
    return apiRequest<TrackingSettings>(`/api/plugins/${pluginId}/tracking/settings`, {
      body: JSON.stringify(input),
      method: 'PUT',
    });
  },

  async updateTrackingSubscription(pluginId, subscriptionId, input) {
    return apiRequest<TrackingSubscription>(
      `/api/plugins/${pluginId}/tracking/subscriptions/${subscriptionId}`,
      {
        body: JSON.stringify(input),
        method: 'PATCH',
      },
    );
  },
};
