import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countArtists, countSearches, monthHuesFor, tapeFactsFromSlug } from '../src/tape-facts.js';

test('a quarter shows only the months that exist, in order', () => {
  const march = { kind: 'monthly', year: 2026, month: 3, hue: 165 };
  const january = { kind: 'monthly', year: 2026, month: 1, hue: 250 };
  const lastYear = { kind: 'monthly', year: 2025, month: 2, hue: 9 };
  const quarter = { kind: 'quarterly', year: 2026, quarter: 1, hue: 265 };
  assert.deepEqual(monthHuesFor(quarter, [march, lastYear, january, quarter]), [250, 165]);
  assert.deepEqual(monthHuesFor(quarter, [quarter]), []);
});

test('counts for the liner notes and the key tooltips', () => {
  const songs = [
    { title: 'A', artists: ['One', 'Two'], links: { spotify: 'https://open.spotify.com/track/1' } },
    { title: 'B', artists: ['Two'] },
  ];
  assert.equal(countArtists(songs), 2);
  assert.deepEqual(countSearches(songs), { spotify: 1, apple: 2, youtube: 2, deezer: 2, tidal: 2 });
});

test('a slug names its kind and period', () => {
  const rows = [
    ['january-2026', { kind: 'monthly', year: 2026, month: 1, title: 'January 2026' }],
    ['top-ten-q1-2026', { kind: 'quarterly', year: 2026, quarter: 1, title: 'Top Ten Q1 2026' }],
    ['top-songs-2026', { kind: 'annual', year: 2026 }],
    ['npm-install-80s', { kind: 'mix' }],
    ['smarch-2026', { kind: 'mix' }],
  ];
  for (const [slug, expectedFacts] of rows) {
    assert.deepEqual(tapeFactsFromSlug(slug), expectedFacts, slug);
  }
});
