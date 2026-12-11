import { isFilledString } from '../src/playlist-file.js';

const apiBase = 'https://api.spotify.com/v1';
const artWidth = 300;

export function playlistIdFromUrl(url) {
  const uriMatch = url.match(/^spotify:playlist:([A-Za-z0-9]+)$/);
  if (uriMatch) {
    return uriMatch[1];
  }

  const webMatch = url.match(
    /^https:\/\/open\.spotify\.com\/(?:intl-[A-Za-z-]+\/)?playlist\/([A-Za-z0-9]+)\/?(?:\?.*)?$/
  );
  if (webMatch) {
    return webMatch[1];
  }

  throw new Error(`That doesn't look like a Spotify playlist link: ${url}`);
}

async function getJson(url, accessToken, fetchPage) {
  const response = await fetchPage(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (response.status === 403 || response.status === 404) {
    const error = new Error(`Spotify won't share this playlist (HTTP ${response.status}).`);
    error.isNotReadable = true;
    throw error;
  }
  if (!response.ok) {
    throw new Error(`Spotify returned HTTP ${response.status} for ${url}`);
  }
  return response.json();
}

export async function fetchPlaylistDetails(playlistId, accessToken) {
  const playlist = await getJson(`${apiBase}/playlists/${playlistId}`, accessToken, fetch);
  return { title: playlist.name, owner: playlist.owner.display_name, description: playlist.description };
}

export async function fetchAllEntries(playlistId, accessToken, fetchPage = fetch) {
  const entries = [];
  let pageUrl = `${apiBase}/playlists/${playlistId}/items?limit=50`;
  while (pageUrl) {
    const page = await getJson(pageUrl, accessToken, fetchPage);
    entries.push(...page.items);
    pageUrl = page.next;
  }
  return entries;
}

function imageClosestToArtWidth(images) {
  let closest;
  for (const image of images) {
    if (!closest || Math.abs(image.width - artWidth) < Math.abs(closest.width - artWidth)) {
      closest = image;
    }
  }
  return closest;
}

export function songsFromEntries(entries) {
  const songs = [];
  const seenSpotifyUrls = new Set();
  let skippedCount = 0;
  let lastAddedAt;
  for (const entry of entries) {
    const track = entry.item ?? entry.track;
    if (!track || track.type === 'episode' || entry.is_local) {
      skippedCount++;
      continue;
    }

    const artists = (track.artists ?? []).map(artist => artist.name).filter(isFilledString);
    if (!isFilledString(track.name) || artists.length === 0) {
      skippedCount++;
      continue;
    }

    const spotifyUrl = track.external_urls?.spotify;
    if (spotifyUrl && seenSpotifyUrls.has(spotifyUrl)) {
      skippedCount++;
      continue;
    }
    seenSpotifyUrls.add(spotifyUrl);

    if (entry.added_at && (!lastAddedAt || Date.parse(entry.added_at) > Date.parse(lastAddedAt))) {
      lastAddedAt = entry.added_at;
    }

    songs.push({
      title: track.name,
      artists,
      isrc: track.external_ids?.isrc,
      durationMs: track.duration_ms,
      spotifyUrl,
      albumId: track.album?.id,
      artUrl: imageClosestToArtWidth(track.album?.images ?? [])?.url,
    });
  }
  return { songs, skippedCount, lastAddedAt };
}
