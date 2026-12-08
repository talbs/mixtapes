import { cp, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { format } from 'prettier';
import formatRules from '../prettier.config.js';
import { listPlaylistFolders, playlistsDir, slugProblem, validatePlaylist } from '../src/playlist-file.js';
import { SERVICES, findService, songLabel } from '../src/services.js';
import { tapeFactsFromSlug } from '../src/tape-facts.js';
import { findAppleLink } from './apple.js';
import { findDeezerLink } from './deezer.js';
import { fetchAllEntries, fetchPlaylistDetails, playlistIdFromUrl, songsFromEntries } from './spotify.js';
import { getAccessToken } from './spotify-login.js';

const usage = 'Usage: npm run add -- <spotify-playlist-url> <slug>';
const noSongsMessage =
  'Spotify returned no songs. It only returns songs for playlists you own. Copy the songs into a playlist of your own and try again.';
const pauseBetweenSongsMs = 3000;
const lookedUpServiceIds = ['spotify', 'apple', 'deezer'];
const artTimeoutMs = 15000;
const namedEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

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

function asLocalDate(moment) {
  const month = String(moment.getMonth() + 1).padStart(2, '0');
  const day = String(moment.getDate()).padStart(2, '0');
  return `${moment.getFullYear()}-${month}-${day}`;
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

async function lookUp(song, findLink, failures) {
  try {
    return await findLink();
  } catch (error) {
    failures.push({ song, reason: error.message });
    return null;
  }
}

async function findLinks(songs) {
  const foundLinks = [];
  const failedLookups = { deezer: [], apple: [] };
  for (const [index, song] of songs.entries()) {
    if (index > 0) {
      await pause(pauseBetweenSongsMs);
    }
    const deezer = await lookUp(song, () => findDeezerLink(song.isrc), failedLookups.deezer);
    const apple = await lookUp(song, () => findAppleLink(song), failedLookups.apple);
    foundLinks.push({ deezer, apple });
    const position = `${index + 1}/${songs.length}`.padStart(7);
    console.log(`${position}  ${songLabel(song)}  deezer ${mark(deezer)} apple ${mark(apple)}`);
  }
  return { foundLinks, failedLookups };
}

function playlistSong(song, links, savedAlbumIds) {
  const savedSong = { title: song.title, artists: song.artists, isrc: song.isrc };
  if (savedAlbumIds.has(song.albumId)) {
    savedSong.art = `art/${song.albumId}.jpg`;
  }
  savedSong.links = {};
  const foundUrls = { spotify: song.spotifyUrl, deezer: links.deezer, apple: links.apple };
  for (const [serviceId, url] of Object.entries(foundUrls)) {
    if (url) {
      savedSong.links[serviceId] = url;
    }
  }
  return savedSong;
}

async function moveIntoPlace(tempDir, playlistDir) {
  await mkdir(playlistsDir(), { recursive: true });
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

function printFailedLookups(failedLookups) {
  for (const [serviceId, failures] of Object.entries(failedLookups)) {
    if (failures.length === 0) {
      continue;
    }
    console.log(`${findService(serviceId).label}: ${failures.length} lookups failed:`);
    for (const { song, reason } of failures) {
      console.log(`  ${songLabel(song)} (${reason})`);
    }
  }
}

function printSummary(playlist, skippedCount, failedLookups) {
  const songs = playlist.songs;
  const songsWithoutArt = songs.filter(song => !song.art).length;
  console.log(`\nSaved ${songs.length} songs to playlists/${playlist.slug}/.`);
  console.log(`Skipped ${skippedCount} (episodes, local files, missing tracks or repeats).`);
  console.log(`Songs without art: ${songsWithoutArt}.`);
  for (const service of lookedUpServiceIds.map(findService)) {
    const exactCount = songs.filter(song => song.links[service.id]).length;
    const searchCount = songs.length - exactCount;
    console.log(`${service.label}: ${exactCount} exact, ${searchCount} search`);
  }
  printFailedLookups(failedLookups);
}

function emptyWholeList() {
  const wholeList = { soundiiz: '' };
  for (const service of SERVICES) {
    if (service.id !== 'spotify') {
      wholeList[service.id] = '';
    }
  }
  return wholeList;
}

async function readSpotifyPlaylist(playlistId) {
  const accessToken = await getAccessToken();
  const details = await fetchPlaylistDetails(playlistId, accessToken);
  const entries = await fetchAllEntries(playlistId, accessToken);
  return { details, ...songsFromEntries(entries) };
}

async function addPlaylist(playlistUrl, slug) {
  const problem = slugProblem(slug, listPlaylistFolders());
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
  const { details, songs, skippedCount, lastAddedAt } = spotifyPlaylist;
  if (songs.length === 0) {
    console.error(noSongsMessage);
    return 1;
  }

  const { title: titleFromSlug, ...periodFields } = tapeFactsFromSlug(slug);
  const draftPlaylist = {
    title: titleFromSlug ?? details.title,
    slug,
    owner: details.owner ?? '',
    description: plainText(details.description),
    savedOn: asLocalDate(new Date()),
    ...(lastAddedAt && { updatedOn: asLocalDate(new Date(lastAddedAt)) }),
    ...periodFields,
    source: `https://open.spotify.com/playlist/${playlistId}`,
    wholeList: emptyWholeList(),
    songs,
  };
  const problems = validatePlaylist(draftPlaylist);
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    return 1;
  }

  const { foundLinks, failedLookups } = await findLinks(songs);

  const tempDir = await mkdtemp(join(tmpdir(), 'mixtapes-add-'));
  try {
    const savedAlbumIds = await downloadAllArt(songs, join(tempDir, 'art'));
    const playlist = {
      ...draftPlaylist,
      songs: songs.map((song, index) => playlistSong(song, foundLinks[index], savedAlbumIds)),
    };

    const playlistFileText = await format(JSON.stringify(playlist, null, 2), { ...formatRules, parser: 'json' });
    await writeFile(join(tempDir, 'playlist.json'), playlistFileText);
    await moveIntoPlace(tempDir, join(playlistsDir(), slug));
    printSummary(playlist, skippedCount, failedLookups);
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
