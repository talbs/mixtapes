import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SERVICES, linkFor, listAsText } from '../../src/services.js';
import { listPlaylistFolders, playlistsDir, slugProblem, validatePlaylist } from '../../src/playlist-file.js';
import {
  cardDesignOf,
  countArtists,
  countSearches,
  hueOf,
  kindOf,
  monthHuesFor,
  yearPatternOf,
} from '../../src/tape-facts.js';
import site from './site.json' with { type: 'json' };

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
  const folderNameProblem = slugProblem(folderName, []);
  if (folderNameProblem) {
    problems.push(folderNameProblem);
  }
  if (problems.length) {
    throw new Error(`${filePath}:\n  ${problems.join('\n  ')}`);
  }
  return playlist;
}

function describeIntro(playlist) {
  const sentences = [];
  if (playlist.description) {
    sentences.push(playlist.description);
  } else {
    sentences.push(`A playlist by ${site.owner}.`);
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

function preparePlaylist(playlist, folderName, folderPath, allPlaylists) {
  const wholeList = playlist.wholeList ?? {};
  const kind = kindOf(playlist);
  return {
    ...playlist,
    slug: folderName,
    updatedOn: playlist.updatedOn ?? playlist.savedOn,
    kind,
    hue: hueOf(playlist),
    design: cardDesignOf(kind),
    pattern: kind === 'mix' ? undefined : yearPatternOf(playlist.year),
    monthHues: monthHuesFor(playlist, allPlaylists),
    artistCount: countArtists(playlist.songs),
    searchCounts: countSearches(playlist.songs),
    songCount: playlist.songs.length,
    pageTitle: `${playlist.title} · ${site.owner}`,
    introText: describeIntro(playlist),
    feedUpdated: `${playlist.savedOn}T12:00:00Z`,
    soundiizUrl: wholeList.soundiiz,
    otherServicePlaylists: listOtherServicePlaylists(wholeList),
    listText: listAsText(playlist.songs),
    songs: playlist.songs.map(song => prepareSong(song, folderPath)),
  };
}

function compareNewestFirst(a, b) {
  const savedGap = b.savedOn.localeCompare(a.savedOn);
  if (savedGap !== 0) {
    return savedGap;
  }
  return b.updatedOn.localeCompare(a.updatedOn);
}

export default async function () {
  const filesRead = [];
  for (const folderName of listPlaylistFolders()) {
    const folderPath = join(playlistsDir(), folderName);
    if (!existsSync(join(folderPath, 'playlist.json'))) {
      console.warn(`build: skipping ${folderPath}, it has no playlist.json`);
      continue;
    }
    filesRead.push({ playlist: await readPlaylist(folderPath, folderName), folderName, folderPath });
  }

  const allPlaylists = filesRead.map(file => file.playlist);
  const playlists = filesRead.map(file =>
    preparePlaylist(file.playlist, file.folderName, file.folderPath, allPlaylists)
  );
  return playlists.sort(compareNewestFirst);
}
