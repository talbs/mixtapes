import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDeezerLink } from '../tools/deezer.js';

const throwsError = Symbol('throws an error');

test('deezer lookup falls back', async () => {
  const deezerUrl = 'https://www.deezer.com/track/2783963122';
  const rows = [
    ['playable', 'USUM72409273', { readable: true, link: deezerUrl }, deezerUrl],
    ['not playable', 'USUM72409273', { readable: false, link: deezerUrl }, null],
    ['not found', 'USUM72409273', { error: { code: 800 } }, null],
    ['a failed request throws', 'USUM72409273', new Error('HTTP 503'), throwsError],
    ['a quota reply throws', 'USUM72409273', { error: { code: 4 } }, throwsError],
    ['no isrc', undefined, { readable: true, link: deezerUrl }, null],
  ];

  for (const [label, isrc, response, expectedLink] of rows) {
    async function fakeFetchJson() {
      if (response instanceof Error) {
        throw response;
      }
      return response;
    }

    if (expectedLink === throwsError) {
      await assert.rejects(findDeezerLink(isrc, fakeFetchJson), label);
    } else {
      assert.equal(await findDeezerLink(isrc, fakeFetchJson), expectedLink, label);
    }
  }
});
