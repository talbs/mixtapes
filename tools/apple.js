import { searchText, withoutCredit } from '../src/services.js';
import { fetchJson as defaultFetchJson } from './fetch-json.js';

function comparable(text) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function isSameSong(result, song) {
  if (!result.trackName || !result.artistName) {
    return false;
  }

  const resultTitle = comparable(withoutCredit(result.trackName));
  const songTitle = comparable(withoutCredit(song.title));
  const resultArtist = comparable(result.artistName);
  const firstArtist = comparable(song.artists[0]);
  if (!songTitle || !firstArtist) {
    return false;
  }

  return resultTitle === songTitle && ` ${resultArtist} `.includes(` ${firstArtist} `);
}

function withoutTrackingParameter(url) {
  const cleanUrl = new URL(url);
  cleanUrl.searchParams.delete('uo');
  return cleanUrl.href;
}

export async function findAppleLink(song, fetchJson = defaultFetchJson) {
  const searchUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(searchText(song))}&entity=song&limit=10`;
  try {
    const { results } = await fetchJson(searchUrl);
    const match = results.find(result => isSameSong(result, song));
    if (!match) {
      return null;
    }
    return withoutTrackingParameter(match.trackViewUrl);
  } catch {
    return null;
  }
}
