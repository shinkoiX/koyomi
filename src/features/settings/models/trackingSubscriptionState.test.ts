import assert from 'node:assert/strict';
import test from 'node:test';

import type {TrackingSubscription} from '@/features/library/models/types';

import {
  selectVisibleJobSubscriptions,
  upsertTrackingSubscription,
} from './trackingSubscriptionState';

test('selects subscriptions whose download status must remain visible', () => {
  const running = createSubscription({
    id: 'running',
    lastDownloadJobId: 'job-1',
    lastUpdateStatus: 'download-started',
  });
  const idle = createSubscription({
    id: 'idle',
    lastDownloadJobId: 'job-2',
    lastUpdateStatus: 'checked',
  });

  assert.deepEqual(selectVisibleJobSubscriptions([running, idle]).map(({id}) => id), ['running']);
});

test('upserts tracking subscriptions while keeping server order stable', () => {
  const existing = createSubscription({id: 'existing', title: 'Old'});
  const updated = createSubscription({id: 'existing', title: 'New'});
  const added = createSubscription({id: 'added'});

  assert.equal(upsertTrackingSubscription([existing], updated)[0].title, 'New');
  assert.deepEqual(
    upsertTrackingSubscription([existing], added).map(({id}) => id),
    ['added', 'existing'],
  );
});

function createSubscription(overrides: Partial<TrackingSubscription>): TrackingSubscription {
  return {
    bookId: 'book',
    bookTitle: 'Book',
    createdAt: '',
    enabled: true,
    externalId: 'external',
    externalUrl: '',
    id: 'subscription',
    lastCheckedAt: '',
    lastDownloadJobId: '',
    lastUpdateError: '',
    lastUpdateStatus: 'never' as const,
    localUpdatedAt: '',
    pendingEpisodeCount: 0,
    pluginId: 'plugin',
    remoteUpdatedAt: '',
    shelfId: 'shelf',
    shelfName: 'Shelf',
    title: 'Title',
    updatedAt: '',
    ...overrides,
  };
}
