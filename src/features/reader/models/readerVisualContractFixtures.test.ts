import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

import {parseReaderVisualContractFixtures} from './readerVisualContractFixtures';

const fixturesUrl = new URL(
  '../../../../design/fixtures/reader-visual-fixtures.json',
  import.meta.url,
);
const contractUrl = new URL('../../../../design/visual-test-contract.json', import.meta.url);

test('shared reader fixtures match the reader visual-contract scenarios', async () => {
  const [fixtureSource, contractSource] = await Promise.all([
    readFile(fixturesUrl, 'utf8'),
    readFile(contractUrl, 'utf8'),
  ]);
  const fixtures = parseReaderVisualContractFixtures(JSON.parse(fixtureSource));
  const contract = JSON.parse(contractSource) as {
    scenarios: Array<{fixture: string; id: string}>;
  };
  const readerScenarios = contract.scenarios.filter(({id}) =>
    [fixtures.epub.scenarioId, fixtures.manga.scenarioId].includes(id),
  );

  assert.deepEqual(
    readerScenarios.map(({id, fixture}) => ({id, fixture})),
    [
      {id: fixtures.epub.scenarioId, fixture: fixtures.epub.fixtureId},
      {id: fixtures.manga.scenarioId, fixture: fixtures.manga.fixtureId},
    ],
  );
  assert.ok(fixtures.epub.chapters.some(({id}) => id === fixtures.epub.selectedChapterId));
  assert.ok(fixtures.manga.volumes.some(({id}) => id === fixtures.manga.selectedVolumeId));
  assert.ok(fixtures.epub.paragraphs.some((paragraph) => paragraph.includes('<ruby>')));
  assert.ok(fixtures.epub.paragraphs.some((paragraph) => paragraph.includes('<img')));
  assert.ok(fixtures.manga.pages.every(({width, height}) => width > 0 && height > 0));
});

test('reader fixture parsing rejects unsupported modes at the JSON boundary', async () => {
  const fixtureSource = await readFile(fixturesUrl, 'utf8');
  const invalidFixture = JSON.parse(fixtureSource) as {
    epub: {appearance: {readingMode: string}};
  };
  invalidFixture.epub.appearance.readingMode = 'continuous-page-turn';

  assert.throws(
    () => parseReaderVisualContractFixtures(invalidFixture),
    /epub appearance readingMode/,
  );
});
