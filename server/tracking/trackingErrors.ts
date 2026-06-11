export class TrackingPluginNotFoundError extends Error {
  constructor() {
    super('Tracking plugin not found.');
    this.name = 'TrackingPluginNotFoundError';
  }
}

export class UnsupportedTrackingShelfError extends Error {
  constructor() {
    super('Tracking subscriptions require a web novel shelf.');
    this.name = 'UnsupportedTrackingShelfError';
  }
}

export class InvalidTrackingSubscriptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidTrackingSubscriptionError';
  }
}

export class TrackingDownloadNotSupportedError extends Error {
  constructor() {
    super('Tracking plugin does not support downloads.');
    this.name = 'TrackingDownloadNotSupportedError';
  }
}

export function getTrackingErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Tracking download failed.';
}
