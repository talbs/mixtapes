import { fetchJson as defaultFetchJson } from './fetch-json.js';

export async function findDeezerLink(isrc, fetchJson = defaultFetchJson) {
  if (!isrc) {
    return null;
  }

  try {
    const track = await fetchJson(`https://api.deezer.com/track/isrc:${encodeURIComponent(isrc)}`);
    if (track.readable && track.link) {
      return track.link;
    }
    return null;
  } catch {
    return null;
  }
}
