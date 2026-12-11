import { readdirSync } from 'node:fs';
import { SERVICES } from './services.js';
import { DATED_KINDS, KINDS } from './tape-facts.js';

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
const playlistKeys = [
  'title',
  'description',
  'savedOn',
  'updatedOn',
  'hue',
  'kind',
  'year',
  'month',
  'quarter',
  'source',
  'wholeList',
  'songs',
];
const songKeys = ['title', 'artists', 'isrc', 'art', 'links'];
const serviceIds = SERVICES.map(service => service.id);
const wholeListKeys = [...serviceIds, 'soundiiz'];

export function isFilledString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function isWholeNumberBetween(value, lowest, highest) {
  return Number.isInteger(value) && value >= lowest && value <= highest;
}

function unknownKeys(object, allowedKeys) {
  const isObject = object !== null && typeof object === 'object' && !Array.isArray(object);
  if (!isObject) {
    return [];
  }
  return Object.keys(object).filter(key => !allowedKeys.includes(key));
}

function tapeFieldProblems(data) {
  const problems = [];
  if (data.hue !== undefined && !(typeof data.hue === 'number' && data.hue >= 0 && data.hue <= 360)) {
    problems.push('hue must be a number from 0 to 360, like 85.');
  }
  if (data.kind !== undefined && !KINDS.includes(data.kind)) {
    problems.push(`"${data.kind}" is not a kind. Use annual, quarterly, monthly or mix.`);
  }
  if (data.year !== undefined && !isWholeNumberBetween(data.year, 2000, 2100)) {
    problems.push('year must be a whole number from 2000 to 2100, like 2026.');
  }
  if (data.quarter !== undefined && !isWholeNumberBetween(data.quarter, 1, 4)) {
    problems.push('quarter must be a whole number from 1 to 4.');
  }
  if (data.month !== undefined && !isWholeNumberBetween(data.month, 1, 12)) {
    problems.push('month must be a whole number from 1 to 12.');
  }

  if (DATED_KINDS.includes(data.kind) && data.hue !== undefined) {
    problems.push(`A ${data.kind} tape takes its hue from its period. Only a mix saves a hue.`);
  }
  if (DATED_KINDS.includes(data.kind) && data.year === undefined) {
    problems.push(`A ${data.kind} tape needs a year.`);
  }
  if (data.kind === 'quarterly' && data.quarter === undefined) {
    problems.push('A quarterly tape needs a quarter.');
  }
  if (data.kind === 'monthly' && data.month === undefined) {
    problems.push('A monthly tape needs a month.');
  }
  return problems;
}

function isIsoDate(value) {
  return typeof value === 'string' && isoDatePattern.test(value) && !Number.isNaN(Date.parse(value));
}

export function playlistsDir() {
  return process.env.PLAYLISTS_DIR ?? 'playlists';
}

export function listPlaylistFolders() {
  try {
    const entries = readdirSync(playlistsDir(), { withFileTypes: true });
    return entries
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
      .sort();
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
    return [];
  }
}

export function slugProblem(slug, existingSlugs) {
  if (!isFilledString(slug)) {
    return 'The slug is missing.';
  }
  if (!slugPattern.test(slug)) {
    return `"${slug}" is not a valid slug. Use lowercase letters, numbers and single hyphens, like top-songs-2026.`;
  }
  if (slug === 'assets') {
    return '"assets" is reserved for the site\'s shared files. Pick another slug.';
  }
  if (existingSlugs.includes(slug)) {
    return `"${slug}" already exists. Pages are frozen. Pick a new slug, or delete playlists/${slug}/ to redo it.`;
  }
  return null;
}

export function validatePlaylist(data) {
  const problems = [];
  if (!isFilledString(data.title)) {
    problems.push('The playlist has no title.');
  }
  for (const key of unknownKeys(data, playlistKeys)) {
    problems.push(`"${key}" is not a playlist field. Use ${playlistKeys.join(', ')}.`);
  }
  for (const key of unknownKeys(data.wholeList, wholeListKeys)) {
    problems.push(`wholeList has "${key}", which is not a service. Use ${wholeListKeys.join(', ')}.`);
  }

  if (!isIsoDate(data.savedOn)) {
    problems.push('savedOn must be a date in YYYY-MM-DD form, like 2026-12-03.');
  }
  if (data.updatedOn !== undefined && !isIsoDate(data.updatedOn)) {
    problems.push('updatedOn must be a date in YYYY-MM-DD form, like 2026-12-03.');
  }

  problems.push(...tapeFieldProblems(data));

  if (!Array.isArray(data.songs) || data.songs.length === 0) {
    problems.push('The playlist has no songs.');
    return problems;
  }

  for (const [index, song] of data.songs.entries()) {
    const songNumber = index + 1;
    if (!isFilledString(song.title)) {
      problems.push(`Song ${songNumber} has no title.`);
    }
    const hasArtists = Array.isArray(song.artists) && song.artists.length > 0 && song.artists.every(isFilledString);
    if (!hasArtists) {
      problems.push(`Song ${songNumber} has no artists.`);
    }
    for (const key of unknownKeys(song, songKeys)) {
      problems.push(`Song ${songNumber} has "${key}", which is not a song field. Use ${songKeys.join(', ')}.`);
    }
    for (const key of unknownKeys(song.links, serviceIds)) {
      problems.push(`Song ${songNumber} links to "${key}", which is not a service. Use ${serviceIds.join(', ')}.`);
    }
  }
  return problems;
}
