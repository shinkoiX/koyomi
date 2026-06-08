import type {CreateTrackingSubscriptionInput, UpdateTrackingSubscriptionInput} from '../types.js';

export function parseCreateTrackingSubscriptionInput(body: unknown):
  | {success: true; data: CreateTrackingSubscriptionInput}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (typeof body.url !== 'string' || !body.url.trim()) {
    return {success: false, error: 'Tracking URL is required.'};
  }

  if (typeof body.shelfId !== 'string' || !body.shelfId.trim()) {
    return {success: false, error: 'Shelf is required.'};
  }

  return {
    success: true,
    data: {
      shelfId: body.shelfId.trim(),
      url: body.url.trim(),
    },
  };
}

export function parseUpdateTrackingSubscriptionInput(body: unknown):
  | {success: true; data: UpdateTrackingSubscriptionInput}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (typeof body.enabled !== 'boolean') {
    return {success: false, error: 'Tracking enabled value must be a boolean.'};
  }

  return {
    success: true,
    data: {
      enabled: body.enabled,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
