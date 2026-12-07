import { SERVICES, linkFor } from './services.js';

export const DATED_KINDS = ['annual', 'quarterly', 'monthly'];
export const KINDS = [...DATED_KINDS, 'mix'];

const HOUSE_HUE = 85;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTH_SLUG_WORDS = MONTH_NAMES.map(name => name.toLowerCase());
const YEAR_PATTERNS = ['slant', 'dots', 'lines'];

export function kindOf(playlist) {
  return playlist.kind ?? 'mix';
}

export function tapeFactsFromSlug(slug) {
  const monthlyMatch = slug.match(/^([a-z]+)-(\d{4})$/);
  if (monthlyMatch) {
    const monthIndex = MONTH_SLUG_WORDS.indexOf(monthlyMatch[1]);
    if (monthIndex !== -1) {
      const year = Number(monthlyMatch[2]);
      return { kind: 'monthly', year, month: monthIndex + 1, title: `${MONTH_NAMES[monthIndex]} ${year}` };
    }
  }

  const quarterlyMatch = slug.match(/^top-ten-q([1-4])-(\d{4})$/);
  if (quarterlyMatch) {
    const quarter = Number(quarterlyMatch[1]);
    const year = Number(quarterlyMatch[2]);
    return { kind: 'quarterly', year, quarter, title: `Top Ten Q${quarter} ${year}` };
  }

  const annualMatch = slug.match(/^top-songs-(\d{4})$/);
  if (annualMatch) {
    return { kind: 'annual', year: Number(annualMatch[1]) };
  }

  return { kind: 'mix' };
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
