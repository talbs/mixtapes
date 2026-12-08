import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findAppleLink } from '../tools/apple.js';

const throwsError = Symbol('throws an error');

test('apple lookup matches strictly', async () => {
  const notLikeUs = { title: 'Not Like Us', artists: ['Kendrick Lamar'] };
  const rightBackToIt = { title: 'Right Back to It', artists: ['Waxahatchee', 'MJ Lenderman'] };
  const kendrickTrack = {
    trackName: 'Not Like Us',
    artistName: 'Kendrick Lamar',
    trackViewUrl: 'https://music.apple.com/us/album/not-like-us/1744776162?i=1744776167&uo=4',
  };
  const pianoCover = {
    trackName: 'Not Like Us',
    artistName: 'Piano Tribute Players',
    trackViewUrl: 'https://music.apple.com/us/album/not-like-us/1750000000?i=1750000001&uo=4',
  };
  const liveVersion = {
    trackName: 'Not Like Us (Live)',
    artistName: 'Kendrick Lamar',
    trackViewUrl: 'https://music.apple.com/us/album/not-like-us-live/1760000000?i=1760000001&uo=4',
  };
  const waxahatcheeTrack = {
    trackName: 'Right Back to It (feat. MJ Lenderman)',
    artistName: 'Waxahatchee',
    trackViewUrl: 'https://music.apple.com/us/album/right-back-to-it/1720000000?i=1720000001&uo=4',
  };
  const timedNotLikeUs = { ...notLikeUs, durationMs: 274192 };
  const longLiveCut = { ...kendrickTrack, trackTimeMillis: 314192 };
  const futureSong = { title: 'Seasons', artists: ['Future'] };
  const futureIslandsTrack = {
    trackName: 'Seasons',
    artistName: 'Future Islands',
    trackViewUrl: 'https://music.apple.com/us/album/seasons/1730000000?i=1730000001&uo=4',
  };
  const rows = [
    [
      'skips a cover for the original',
      notLikeUs,
      { results: [pianoCover, kendrickTrack] },
      'https://music.apple.com/us/album/not-like-us/1744776162?i=1744776167',
    ],
    ['a cover only', notLikeUs, { results: [pianoCover] }, null],
    ['a live version only', notLikeUs, { results: [liveVersion] }, null],
    [
      'a featured artist in the title',
      rightBackToIt,
      { results: [waxahatcheeTrack] },
      'https://music.apple.com/us/album/right-back-to-it/1720000000?i=1720000001',
    ],
    ['same title, live cut 40 s longer', timedNotLikeUs, { results: [longLiveCut] }, null],
    ['Future vs Future Islands', futureSong, { results: [futureIslandsTrack] }, null],
    ['no results', notLikeUs, { results: [] }, null],
    ['a failed request throws', notLikeUs, new Error('HTTP 403'), throwsError],
  ];

  for (const [label, song, response, expectedLink] of rows) {
    async function fakeFetchJson() {
      if (response instanceof Error) {
        throw response;
      }
      return response;
    }

    if (expectedLink === throwsError) {
      await assert.rejects(findAppleLink(song, fakeFetchJson), label);
    } else {
      assert.equal(await findAppleLink(song, fakeFetchJson), expectedLink, label);
    }
  }
});
