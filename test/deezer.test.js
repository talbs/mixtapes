import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDeezerLink } from '../tools/deezer.js';

test('deezer lookup falls back', async () => {
  const deezerUrl = 'https://www.deezer.com/track/2783963122';
  const rows = [
    ['playable', 'USUM72409273', { readable: true, link: deezerUrl }, deezerUrl],
    ['not playable', 'USUM72409273', { readable: false, link: deezerUrl }, null],
    ['not found', 'USUM72409273', { error: { code: 800 } }, null],
    ['network error', 'USUM72409273', new Error('network down'), null],
    ['no isrc', undefined, { readable: true, link: deezerUrl }, null],
  ];

  for (const [label, isrc, response, expectedLink] of rows) {
    async function fakeFetchJson() {
      if (response instanceof Error) {
        throw response;
      }
      return response;
    }

    assert.equal(await findDeezerLink(isrc, fakeFetchJson), expectedLink, label);
  }
});
