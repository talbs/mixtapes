import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchAllEntries, songsFromEntries } from '../tools/spotify.js';

function trackEntry(overrides = {}) {
  return {
    added_at: '2026-11-30T12:00:00Z',
    is_local: false,
    item: {
      album: {
        id: '2up3OPMp9Tb4dAKM2erWXQ',
        images: [
          { url: 'https://i.scdn.co/image/large', height: 640, width: 640 },
          { url: 'https://i.scdn.co/image/medium', height: 300, width: 300 },
          { url: 'https://i.scdn.co/image/small', height: 64, width: 64 },
        ],
      },
      artists: [{ name: 'Waxahatchee' }, { name: 'MJ Lenderman' }],
      external_ids: { isrc: 'USMRG2400001' },
      external_urls: { spotify: 'https://open.spotify.com/track/abc' },
      name: 'Right Back to It',
      type: 'track',
      is_local: false,
      ...overrides,
    },
  };
}

test('every page is fetched in order', async () => {
  const pages = {
    'https://api.spotify.com/v1/playlists/list123/items?limit=50': {
      items: [trackEntry({ name: 'First' }), trackEntry({ name: 'Second' })],
      next: 'https://api.spotify.com/v1/playlists/list123/items?offset=2&limit=50',
    },
    'https://api.spotify.com/v1/playlists/list123/items?offset=2&limit=50': {
      items: [trackEntry({ name: 'Third' })],
      next: null,
    },
  };
  async function fakeFetchPage(url, options) {
    assert.equal(options.headers.Authorization, 'Bearer token');
    return { ok: true, status: 200, json: async () => pages[url] };
  }

  const entries = await fetchAllEntries('list123', 'token', fakeFetchPage);

  assert.deepEqual(
    entries.map(entry => entry.item.name),
    ['First', 'Second', 'Third']
  );
});

test('entries become songs', () => {
  const rows = [
    [
      'a full track',
      [trackEntry()],
      1,
      0,
      {
        title: 'Right Back to It',
        artists: ['Waxahatchee', 'MJ Lenderman'],
        isrc: 'USMRG2400001',
        spotifyUrl: 'https://open.spotify.com/track/abc',
        albumId: '2up3OPMp9Tb4dAKM2erWXQ',
        artUrl: 'https://i.scdn.co/image/medium',
      },
    ],
    ['no isrc', [trackEntry({ external_ids: undefined })], 1, 0, { isrc: undefined }],
    ['no name', [trackEntry({ name: '' })], 0, 1, {}],
    ['a removed track', [{ is_local: false, item: null }], 0, 1, {}],
    ['a podcast episode', [trackEntry({ type: 'episode' })], 0, 1, {}],
    ['a local file', [{ ...trackEntry(), is_local: true }], 0, 1, {}],
    ['the same track twice', [trackEntry(), trackEntry()], 1, 1, {}],
  ];

  for (const [label, entries, expectedSongCount, expectedSkippedCount, expectedFirstSong] of rows) {
    const { songs, skippedCount } = songsFromEntries(entries);
    assert.equal(songs.length, expectedSongCount, label);
    assert.equal(skippedCount, expectedSkippedCount, label);
    for (const [field, value] of Object.entries(expectedFirstSong)) {
      assert.deepEqual(songs[0][field], value, `${label}: ${field}`);
    }
  }
});

test('the newest added date is kept', () => {
  const firstTrack = { external_urls: { spotify: 'https://open.spotify.com/track/first' } };
  const secondTrack = { external_urls: { spotify: 'https://open.spotify.com/track/second' } };
  const older = { ...trackEntry(firstTrack), added_at: '2026-11-03T14:24:16Z' };
  const newer = { ...trackEntry(secondTrack), added_at: '2026-11-24T04:00:40Z' };
  const undated = { ...trackEntry(secondTrack), added_at: null };
  const newerRepeat = { ...trackEntry(firstTrack), added_at: newer.added_at };
  const newerEpisode = { ...trackEntry({ type: 'episode' }), added_at: newer.added_at };
  const rows = [
    ['newest first', [newer, older], newer.added_at],
    ['newest last', [older, newer], newer.added_at],
    ['an entry with no date', [older, undated], older.added_at],
    ['no dates at all', [undated], undefined],
    ['a newer skipped entry', [older, newerRepeat, newerEpisode], older.added_at],
  ];

  for (const [label, entries, expectedLastAddedAt] of rows) {
    assert.equal(songsFromEntries(entries).lastAddedAt, expectedLastAddedAt, label);
  }
});
