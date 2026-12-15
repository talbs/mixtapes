import { test } from 'node:test';
import assert from 'node:assert/strict';
import { YEAR_LOOKS } from '../src/looks.js';
import {
  bandToneOf,
  colorOf,
  contrastOf,
  countArtists,
  countSearches,
  stripesFor,
  tapeFactsFromSlug,
} from '../src/tape-facts.js';

test("a tape's color comes from its year's Look", () => {
  const arcade = YEAR_LOOKS[2026].quarters;
  const near = (actual, expected) => {
    assert.ok(Math.abs(actual.l - expected.l) < 0.001);
    assert.ok(Math.abs(actual.c - expected.c) < 0.001);
    assert.ok(Math.abs(actual.h - expected.h) < 0.1);
  };
  near(colorOf({ kind: 'monthly', year: 2026, month: 2 }), arcade[0]);
  near(colorOf({ kind: 'monthly', year: 2026, month: 1, hue: 9 }), { l: 0.72, c: 0.1667, h: 291.67 });
  near(colorOf({ kind: 'monthly', year: 2027, month: 2 }), arcade[0]);
  near(colorOf({ kind: 'quarterly', year: 2026, quarter: 3 }), arcade[2]);
  near(colorOf({ hue: 240 }), { l: 0.843, c: 0.141, h: 240 });
  assert.equal(colorOf({}), null);
  assert.equal(stripesFor({ kind: 'quarterly', year: 2026, quarter: 1 }).length, 3);
  assert.deepEqual(stripesFor({ kind: 'annual', year: 2026 }), arcade);
  assert.deepEqual(stripesFor({ hue: 240 }), []);
  const july = colorOf({ kind: 'monthly', year: 2026, month: 7 });
  assert.ok(july.h <= 70 || july.h >= 100, 'a blended month keeps off the lamp');
});

test("every month's cassette band keeps its print readable", () => {
  const darkInk = { l: 0.183, c: 0.009, h: 85 };
  for (const year of Object.keys(YEAR_LOOKS).map(Number)) {
    for (let month = 1; month <= 12; month++) {
      const band = bandToneOf(colorOf({ kind: 'monthly', year, month }));
      assert.ok(contrastOf(darkInk, band) >= 4.5, `${year} month ${month}`);
    }
  }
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
