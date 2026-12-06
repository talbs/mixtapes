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
