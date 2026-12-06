import { cp, mkdir, mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { slugProblem, validatePlaylist } from '../src/playlist-file.js';
import { SERVICES } from '../src/services.js';
import { findAppleLink } from './apple.js';
import { findDeezerLink } from './deezer.js';
import { fetchAllEntries, fetchPlaylistDetails, playlistIdFromUrl, songsFromEntries } from './spotify.js';
import { getAccessToken } from './spotify-login.js';

const playlistsDir = fileURLToPath(new URL('../playlists', import.meta.url));
const usage = 'Usage: npm run add -- <spotify-playlist-url> <slug>';
const noSongsMessage =
  'Spotify returned no songs. It only returns songs for playlists you own. Copy the songs into a playlist of your own and try again.';
const pauseBetweenSongsMs = 3000;
const artTimeoutMs = 15000;
const namedEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

async function existingSlugs() {
  try {
    const entries = await readdir(playlistsDir, { withFileTypes: true });
    return entries.filter(entry => entry.isDirectory()).map(entry => entry.name);
  } catch {
    return [];
  }
}

function decodeEntity(entity, name) {
  if (!name.startsWith('#')) {
    return namedEntities[name] ?? entity;
  }
  const isHex = name[1] === 'x' || name[1] === 'X';
  const codePoint = isHex ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
  if (Number.isNaN(codePoint) || codePoint > 0x10ffff) {
    return entity;
  }
  return String.fromCodePoint(codePoint);
}

function plainText(html) {
  const withoutTags = (html ?? '').replace(/<[^>]*>/g, '');
  return withoutTags.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, decodeEntity).trim();
}

function todayAsLocalDate() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

async function downloadArt(artUrl, artPath) {
  try {
    const response = await fetch(artUrl, { signal: AbortSignal.timeout(artTimeoutMs) });
    if (!response.ok) {
      return false;
    }
    await writeFile(artPath, Buffer.from(await response.arrayBuffer()));
    return true;
  } catch {
    return false;
  }
}

async function downloadAllArt(songs, artDir) {
  await mkdir(artDir, { recursive: true });
  const savedAlbumIds = new Set();
  const triedAlbumIds = new Set();
  for (const song of songs) {
    if (!song.albumId || !song.artUrl || triedAlbumIds.has(song.albumId)) {
      continue;
    }
    triedAlbumIds.add(song.albumId);
    if (await downloadArt(song.artUrl, join(artDir, `${song.albumId}.jpg`))) {
      savedAlbumIds.add(song.albumId);
    }
  }
  return savedAlbumIds;
}

function mark(link) {
  return link ? '✓' : '–';
}

async function findLinks(songs) {
  const foundLinks = [];
  for (const [index, song] of songs.entries()) {
    if (index > 0) {
      await pause(pauseBetweenSongsMs);
    }
    const deezer = await findDeezerLink(song.isrc);
    const apple = await findAppleLink(song);
    foundLinks.push({ deezer, apple });
    const position = `${index + 1}/${songs.length}`.padStart(7);
    console.log(`${position}  ${song.artists.join(', ')} - ${song.title}  deezer ${mark(deezer)} apple ${mark(apple)}`);
  }
  return foundLinks;
}

function playlistSong(song, links, savedAlbumIds) {
  const savedSong = { title: song.title, artists: song.artists, isrc: song.isrc };
  if (savedAlbumIds.has(song.albumId)) {
    savedSong.art = `art/${song.albumId}.jpg`;
  }
  savedSong.links = {};
  if (song.spotifyUrl) {
    savedSong.links.spotify = song.spotifyUrl;
  }
  if (links.deezer) {
    savedSong.links.deezer = links.deezer;
  }
  if (links.apple) {
    savedSong.links.apple = links.apple;
  }
  return savedSong;
}

async function moveIntoPlace(tempDir, playlistDir) {
  await mkdir(playlistsDir, { recursive: true });
  try {
    await rename(tempDir, playlistDir);
  } catch (error) {
    if (error.code !== 'EXDEV') {
      throw error;
    }
    await cp(tempDir, playlistDir, { recursive: true });
    await rm(tempDir, { recursive: true, force: true });
  }
}

function printSummary(playlist, skippedCount) {
  const songs = playlist.songs;
  const songsWithoutArt = songs.filter(song => !song.art).length;
  console.log(`\nSaved ${songs.length} songs to playlists/${playlist.slug}/.`);
  console.log(`Skipped ${skippedCount} (episodes, local files or missing tracks).`);
  console.log(`Songs without art: ${songsWithoutArt}.`);
  for (const service of SERVICES) {
    const exactCount = songs.filter(song => song.links[service.id]).length;
    const searchCount = songs.length - exactCount;
    console.log(`${service.label}: ${exactCount} exact, ${searchCount} search`);
  }
}

async function readSpotifyPlaylist(playlistId) {
  const accessToken = await getAccessToken();
  const details = await fetchPlaylistDetails(playlistId, accessToken);
  const entries = await fetchAllEntries(playlistId, accessToken);
  return { details, ...songsFromEntries(entries) };
}

async function addPlaylist(playlistUrl, slug) {
  const problem = slugProblem(slug, await existingSlugs());
  if (problem) {
    console.error(problem);
    return 1;
  }

  let playlistId;
  try {
    playlistId = playlistIdFromUrl(playlistUrl);
  } catch (error) {
    console.error(error.message);
    return 1;
  }

  let spotifyPlaylist;
  try {
    spotifyPlaylist = await readSpotifyPlaylist(playlistId);
  } catch (error) {
    console.error(error.isNotReadable ? noSongsMessage : error.message);
    return 1;
  }
  const { details, songs, skippedCount } = spotifyPlaylist;
  if (songs.length === 0) {
    console.error(noSongsMessage);
    return 1;
  }

  const draftPlaylist = {
    title: details.title,
    slug,
    owner: details.owner ?? '',
    description: plainText(details.description),
    savedOn: todayAsLocalDate(),
    source: `https://open.spotify.com/playlist/${playlistId}`,
    wholeList: { soundiiz: '', apple: '', youtube: '', deezer: '', tidal: '' },
    songs: songs.map(song => ({ title: song.title, artists: song.artists, isrc: song.isrc })),
  };
  const problems = validatePlaylist(draftPlaylist);
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    return 1;
  }

  const foundLinks = await findLinks(songs);

  const tempDir = await mkdtemp(join(tmpdir(), 'playlist-page-add-'));
  try {
    const savedAlbumIds = await downloadAllArt(songs, join(tempDir, 'art'));
    const playlist = {
      ...draftPlaylist,
      songs: songs.map((song, index) => playlistSong(song, foundLinks[index], savedAlbumIds)),
    };

    await writeFile(join(tempDir, 'playlist.json'), `${JSON.stringify(playlist, null, 2)}\n`);
    await moveIntoPlace(tempDir, join(playlistsDir, slug));
    printSummary(playlist, skippedCount);
    return 0;
  } catch (error) {
    await rm(tempDir, { recursive: true, force: true });
    throw error;
  }
}

if (import.meta.main) {
  const [playlistUrl, slug] = process.argv.slice(2);
  if (!playlistUrl || !slug) {
    console.error(usage);
    process.exitCode = 1;
  } else {
    process.exitCode = await addPlaylist(playlistUrl, slug);
  }
}
