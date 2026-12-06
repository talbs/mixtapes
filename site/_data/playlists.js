import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SERVICES, linkFor, listAsText } from '../../src/services.js';
import { listPlaylistFolders, playlistsDir, validatePlaylist } from '../../src/playlist-file.js';

const savedOnFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

async function readPlaylist(folderPath, folderName) {
  const filePath = join(folderPath, 'playlist.json');
  let playlist;
  try {
    playlist = JSON.parse(await readFile(filePath, 'utf8'));
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    throw new Error(`${filePath}: ${error.message}`);
  }
  const problems = validatePlaylist(playlist);
  if (problems.length) {
    throw new Error(`${filePath}:\n  ${problems.join('\n  ')}`);
  }
  if (playlist.slug !== folderName) {
    throw new Error(`${filePath}: slug "${playlist.slug}" does not match its folder "${folderName}"`);
  }
  return playlist;
}

function describeIntro(playlist) {
  const sentences = [];
  if (playlist.description) {
    sentences.push(playlist.description);
  } else if (playlist.owner) {
    sentences.push(`A playlist by ${playlist.owner}.`);
  }
  sentences.push(`Saved ${savedOnFormat.format(new Date(playlist.savedOn))}.`);
  return sentences.join(' ');
}

function listOtherServicePlaylists(wholeList) {
  const buttons = [];
  for (const service of SERVICES) {
    const url = wholeList[service.id];
    if (service.id !== 'spotify' && url) {
      buttons.push({ label: service.label, url });
    }
  }
  return buttons;
}

function prepareSong(song, folderPath) {
  const serviceLinks = [];
  const exactServiceIds = [];
  for (const service of SERVICES) {
    const link = linkFor(song, service.id);
    serviceLinks.push({ id: service.id, url: link.url });
    if (link.isExact) {
      exactServiceIds.push(service.id);
    }
  }
  return {
    ...song,
    artistsText: song.artists.join(', '),
    spotifyUrl: serviceLinks.find(link => link.id === 'spotify').url,
    serviceLinks,
    exactIds: exactServiceIds.join(' '),
    artFile: song.art && join(folderPath, song.art),
  };
}

function preparePlaylist(playlist, folderPath) {
  const wholeList = playlist.wholeList ?? {};
  return {
    ...playlist,
    pageTitle: playlist.owner ? `${playlist.title} · ${playlist.owner}` : playlist.title,
    introText: describeIntro(playlist),
    feedUpdated: `${playlist.savedOn}T12:00:00Z`,
    soundiizUrl: wholeList.soundiiz,
    otherServicePlaylists: listOtherServicePlaylists(wholeList),
    listText: listAsText(playlist.songs),
    songs: playlist.songs.map(song => prepareSong(song, folderPath)),
  };
}

export default async function () {
  const playlists = [];
  for (const folderName of listPlaylistFolders()) {
    const folderPath = join(playlistsDir(), folderName);
    if (!existsSync(join(folderPath, 'playlist.json'))) {
      console.warn(`build: skipping ${folderPath}, it has no playlist.json`);
      continue;
    }
    playlists.push(preparePlaylist(await readPlaylist(folderPath, folderName), folderPath));
  }
  return playlists.sort((a, b) => b.savedOn.localeCompare(a.savedOn));
}
