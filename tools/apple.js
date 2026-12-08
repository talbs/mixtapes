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

const allowedLengthDifferenceMs = 3000;

function isSameLength(result, song) {
  if (!result.trackTimeMillis || !song.durationMs) {
    return true;
  }
  return Math.abs(result.trackTimeMillis - song.durationMs) <= allowedLengthDifferenceMs;
}

function isSameArtist(resultArtistName, firstArtist) {
  if (comparable(resultArtistName) === firstArtist) {
    return true;
  }
  const resultArtists = resultArtistName.split(/[,&]/).map(comparable);
  return resultArtists.includes(firstArtist);
}

function isSameSong(result, song) {
  if (!result.trackName || !result.artistName) {
    return false;
  }

  const resultTitle = comparable(withoutCredit(result.trackName));
  const songTitle = comparable(withoutCredit(song.title));
  const firstArtist = comparable(song.artists[0]);
  if (!songTitle || !firstArtist) {
    return false;
  }

  return resultTitle === songTitle && isSameArtist(result.artistName, firstArtist) && isSameLength(result, song);
}

function withoutTrackingParameter(url) {
  const cleanUrl = new URL(url);
  cleanUrl.searchParams.delete('uo');
  return cleanUrl.href;
}

export async function findAppleLink(song, fetchJson = defaultFetchJson) {
  const searchUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(searchText(song))}&entity=song&limit=10`;
  const { results } = await fetchJson(searchUrl);
  const match = results.find(result => isSameSong(result, song));
  if (!match) {
    return null;
  }
  return withoutTrackingParameter(match.trackViewUrl);
}
