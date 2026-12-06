import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDeezerLink } from '../tools/deezer.js';

test('deezer lookup falls back', async () => {
  const deezerUrl = 'https://www.deezer.com/track/2783963122';
  const rows = [
    ['USUM72409273', { readable: true, link: deezerUrl }, deezerUrl, 1],
    ['USUM72409273', { readable: false, link: deezerUrl }, null, 1],
    ['USUM72409273', { error: { code: 800 } }, null, 1],
    ['USUM72409273', new Error('network down'), null, 1],
    [undefined, { readable: true, link: deezerUrl }, null, 0],
  ];

  for (const [isrc, response, expectedLink, expectedRequestCount] of rows) {
    const requestedUrls = [];
    async function fakeFetchJson(url) {
      requestedUrls.push(url);
      if (response instanceof Error) {
        throw response;
      }
      return response;
    }

    assert.equal(await findDeezerLink(isrc, fakeFetchJson), expectedLink);
    assert.equal(requestedUrls.length, expectedRequestCount);
  }
});
