import { SERVICES, linkFor } from './services.js';

export const DATED_KINDS = ['annual', 'quarterly', 'monthly'];
export const KINDS = [...DATED_KINDS, 'mix'];

const HOUSE_HUE = 85;
const YEAR_PATTERNS = ['slant', 'dots', 'lines'];

export function kindOf(playlist) {
  return playlist.kind ?? 'mix';
}

export function hueOf(playlist) {
  return playlist.hue ?? HOUSE_HUE;
}

export function cardDesignOf(kind) {
  if (kind === 'monthly') {
    return 'tab';
  }
  if (kind === 'quarterly' || kind === 'annual') {
    return 'months';
  }
  return 'paper';
}

export function yearPatternOf(year) {
  return YEAR_PATTERNS[year % 3];
}

function monthsCoveredBy(playlist) {
  const kind = kindOf(playlist);
  if (kind === 'annual') {
    return { first: 1, last: 12 };
  }
  if (kind === 'quarterly') {
    const first = (playlist.quarter - 1) * 3 + 1;
    return { first, last: first + 2 };
  }
  return null;
}

export function monthHuesFor(playlist, allPlaylists) {
  const months = monthsCoveredBy(playlist);
  if (!months) {
    return [];
  }
  const monthlyTapes = [];
  for (const other of allPlaylists) {
    const isMonthInRange =
      kindOf(other) === 'monthly' &&
      other.year === playlist.year &&
      other.month >= months.first &&
      other.month <= months.last;
    if (isMonthInRange) {
      monthlyTapes.push(other);
    }
  }
  monthlyTapes.sort((a, b) => a.month - b.month);
  return monthlyTapes.map(hueOf);
}

export function countArtists(songs) {
  const names = new Set();
  for (const song of songs) {
    for (const artist of song.artists) {
      names.add(artist);
    }
  }
  return names.size;
}

export function countSearches(songs) {
  const counts = {};
  for (const service of SERVICES) {
    counts[service.id] = 0;
    for (const song of songs) {
      if (!linkFor(song, service.id).isExact) {
        counts[service.id] += 1;
      }
    }
  }
  return counts;
}
