import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linkFor, listAsText } from '../src/services.js';

test('link building', () => {
  const kendrick = { title: 'Not Like Us', artists: ['Kendrick Lamar'] };
  const linked = {
    ...kendrick,
    links: { spotify: 'https://open.spotify.com/track/abc', deezer: 'https://www.deezer.com/track/123' },
  };
  const rows = [
    [linked, 'spotify', { url: 'https://open.spotify.com/track/abc', isExact: true }],
    [linked, 'deezer', { url: 'https://www.deezer.com/track/123', isExact: true }],
    [
      kendrick,
      'apple',
      { url: 'https://music.apple.com/us/search?term=Kendrick%20Lamar%20Not%20Like%20Us', isExact: false },
    ],
    [
      { title: 'Right Back to It', artists: ['Waxahatchee', 'MJ Lenderman'] },
      'tidal',
      { url: 'https://tidal.com/search?q=Waxahatchee%20MJ%20Lenderman%20Right%20Back%20to%20It', isExact: false },
    ],
    [
      { title: 'Who Made Who?', artists: ['AC/DC'] },
      'deezer',
      { url: 'https://www.deezer.com/search/AC%20DC%20Who%20Made%20Who%3F', isExact: false },
    ],
    [
      { title: 'Who Made Who?', artists: ['AC/DC'] },
      'spotify',
      { url: 'https://open.spotify.com/search/AC%2FDC%20Who%20Made%20Who%3F', isExact: false },
    ],
    [
      { title: 'Heroes - 2017 Remaster', artists: ['David Bowie'] },
      'apple',
      { url: 'https://music.apple.com/us/search?term=David%20Bowie%20Heroes', isExact: false },
    ],
    [
      { title: 'Right Back to It (feat. MJ Lenderman)', artists: ['Waxahatchee'] },
      'apple',
      { url: 'https://music.apple.com/us/search?term=Waxahatchee%20Right%20Back%20to%20It', isExact: false },
    ],
    [
      { title: 'America', artists: ['Simon & Garfunkel'] },
      'youtube',
      { url: 'https://music.youtube.com/search?q=Simon%20%26%20Garfunkel%20America', isExact: false },
    ],
  ];
  for (const [song, serviceId, expected] of rows) {
    assert.deepEqual(linkFor(song, serviceId), expected, `${song.title} on ${serviceId}`);
  }
});

test('list as text', () => {
  const songs = [
    { title: 'Not Like Us', artists: ['Kendrick Lamar'] },
    { title: 'Right Back to It', artists: ['Waxahatchee', 'MJ Lenderman'] },
  ];
  assert.equal(listAsText(songs), '1. Kendrick Lamar - Not Like Us\n2. Waxahatchee, MJ Lenderman - Right Back to It');
});
