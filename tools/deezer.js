import { fetchJson as defaultFetchJson } from './fetch-json.js';

const quotaErrorCode = 4;

export async function findDeezerLink(isrc, fetchJson = defaultFetchJson) {
  if (!isrc) {
    return null;
  }

  try {
    const track = await fetchJson(`https://api.deezer.com/track/isrc:${encodeURIComponent(isrc)}`);
    if (track.error?.code === quotaErrorCode) {
      throw new Error(`Deezer quota reached for ISRC ${isrc}`);
    }
    if (track.readable && track.link) {
      return track.link;
    }
    return null;
  } catch {
    return null;
  }
}
