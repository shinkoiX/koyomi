import assert from 'node:assert/strict';
import test from 'node:test';

import {toCoverBatchQuery, toPaginationQuery} from './gatewayQuery';

test('builds stable pagination query parameters', () => {
  assert.equal(toPaginationQuery(undefined), '');
  assert.equal(toPaginationQuery({offset: 20}), '?offset=20');
  assert.equal(toPaginationQuery({limit: 40, offset: 20}), '?offset=20&limit=40');
});

test('encodes cover exclusions as repeated query parameters', () => {
  assert.equal(
    toCoverBatchQuery({count: 4, excludedCovers: ['/covers/a b.jpg', '/covers/c.jpg']}),
    '?count=4&excludeCover=%2Fcovers%2Fa+b.jpg&excludeCover=%2Fcovers%2Fc.jpg',
  );
});
