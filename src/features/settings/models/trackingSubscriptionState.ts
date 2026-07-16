import type {TrackingSubscription} from '@/features/library/models/types';

export function selectVisibleJobSubscriptions(subscriptions: TrackingSubscription[]) {
  return subscriptions.filter((subscription) => (
    subscription.lastDownloadJobId && (
      subscription.lastUpdateStatus === 'download-started'
      || subscription.lastUpdateStatus === 'error'
      || (!subscription.bookId && !subscription.enabled)
    )
  ));
}

export function upsertTrackingSubscription(
  subscriptions: TrackingSubscription[],
  subscription: TrackingSubscription,
) {
  const existingIndex = subscriptions.findIndex((item) => item.id === subscription.id);

  if (existingIndex === -1) {
    return [subscription, ...subscriptions];
  }

  return subscriptions.map((item) => item.id === subscription.id ? subscription : item);
}
