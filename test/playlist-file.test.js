import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slugProblem, validatePlaylist } from '../src/playlist-file.js';

const minimal = JSON.parse(readFileSync(new URL('fixtures/minimal/playlist.json', import.meta.url), 'utf8'));

test('hand-written file rules', () => {
  const [firstSong, secondSong] = minimal.songs;
  const rows = [
    ['the minimal fixture', minimal, 0],
    ['missing title', { ...minimal, title: undefined }, 1],
    ['a song with no artists', { ...minimal, songs: [{ ...firstSong, artists: [] }, secondSong] }, 1],
    ['a song with no title', { ...minimal, songs: [{ ...firstSong, title: undefined }, secondSong] }, 1],
    ['missing songs', { ...minimal, songs: undefined }, 1],
    ['missing savedOn', { ...minimal, savedOn: undefined }, 1],
    ['savedOn with a time', { ...minimal, savedOn: '2026-12-03T10:00' }, 1],
    ['an updatedOn date', { ...minimal, updatedOn: '2026-11-24' }, 0],
    ['updatedOn with a time', { ...minimal, updatedOn: '2026-11-24T04:00:40Z' }, 1],
    ['a monthly tape', { ...minimal, kind: 'monthly', year: 2026, month: 11 }, 0],
    ['a hue on a monthly tape', { ...minimal, hue: 15, kind: 'monthly', year: 2026, month: 11 }, 1],
    ['a two-digit year', { ...minimal, kind: 'annual', year: 26 }, 1],
    ['an unknown top-level key', { ...minimal, color: 'red' }, 1],
    ['the old slug field', { ...minimal, slug: 'minimal' }, 1],
    ['an unknown link key', { ...minimal, songs: [{ ...firstSong, links: { appel: 'https://x' } }, secondSong] }, 1],
    ['hue out of range', { ...minimal, hue: 400 }, 1],
    ['an unknown kind', { ...minimal, kind: 'weekly' }, 1],
    ['a dated kind with no year', { ...minimal, kind: 'annual' }, 1],
    ['a monthly tape with no month', { ...minimal, kind: 'monthly', year: 2026 }, 1],
    ['a quarterly tape with no quarter', { ...minimal, kind: 'quarterly', year: 2026 }, 1],
    ['month out of range', { ...minimal, kind: 'monthly', year: 2026, month: 13 }, 1],
  ];
  for (const [label, data, expectedCount] of rows) {
    assert.equal(validatePlaylist(data).length, expectedCount, label);
  }
});

test('slug rules', () => {
  const rows = [
    ['top-songs-2026', [], true],
    ['top-songs-2026', ['top-songs-2026'], false],
    ['Top Songs', [], false],
    ['../x', [], false],
    ['assets', [], false],
    ['', [], false],
  ];
  for (const [slug, existingSlugs, isValid] of rows) {
    assert.equal(slugProblem(slug, existingSlugs) === null, isValid, `"${slug}"`);
  }
});
