import { YEAR_LOOKS, lookFor } from './looks.js';
import { SERVICES, linkFor } from './services.js';

export const DATED_KINDS = ['annual', 'quarterly', 'monthly'];
export const KINDS = [...DATED_KINDS, 'mix'];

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
const MIX_LIGHTNESS = 0.843;
const MIX_CHROMA = 0.141;
const LAMP_HUE = 85;
const LAMP_REACH = 15;
const LAMP_CHROMA = 0.1;
const LOWEST_LOOK_LIGHTNESS = 0.6;
const BAND_LIGHTENING_STEP = 0.005;
const READABLE_CONTRAST = 4.5;
// The value behind --on-tape in tokens.css: change them together.
const DARK_INK = { l: 0.183, c: 0.009, h: 85 };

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

export function cardDesignOf(kind) {
  if (kind === 'monthly') {
    return 'tab';
  }
  if (kind === 'quarterly' || kind === 'annual') {
    return 'months';
  }
  return 'paper';
}

function keepOffTheLamp(color) {
  const isNearTheLamp = color.c > LAMP_CHROMA && Math.abs(color.h - LAMP_HUE) < LAMP_REACH;
  if (!isNearTheLamp) {
    return color;
  }
  const nearerEdge = color.h < LAMP_HUE ? LAMP_HUE - LAMP_REACH : LAMP_HUE + LAMP_REACH;
  return { ...color, h: nearerEdge };
}

function blend(from, toward, amount) {
  const hueStep = ((toward.h - from.h + 540) % 360) - 180;
  return {
    l: from.l + (toward.l - from.l) * amount,
    c: from.c + (toward.c - from.c) * amount,
    h: (from.h + hueStep * amount + 360) % 360,
  };
}

function checkLookLightness(look) {
  for (const color of look.quarters) {
    if (color.l < LOWEST_LOOK_LIGHTNESS) {
      throw new Error(
        `The ${look.name} Look has a color darker than lightness ${LOWEST_LOOK_LIGHTNESS}: ${cssColor(color)}.`
      );
    }
  }
}

function checkLookPrint(look) {
  const quarters = look.quarters.map(keepOffTheLamp);
  for (let month = 1; month <= 12; month++) {
    const color = monthColorIn(quarters, month);
    const isLabelReadable = contrastOf(DARK_INK, color) >= READABLE_CONTRAST;
    if (!isLabelReadable) {
      throw new Error(`The ${look.name} Look's month ${month} prints below ${READABLE_CONTRAST}:1 on its cassette.`);
    }
  }
}

function quarterColorsFor(year) {
  return lookFor(year).quarters.map(keepOffTheLamp);
}

function monthColor(year, month) {
  return monthColorIn(quarterColorsFor(year), month);
}

function monthColorIn(quarters, month) {
  const quarterIndex = Math.floor((month - 1) / 3);
  const placeInQuarter = (month - 1) % 3;
  const ownColor = quarters[quarterIndex];
  if (placeInQuarter === 1) {
    return ownColor;
  }
  const neighborIndex = placeInQuarter === 0 ? (quarterIndex + 3) % 4 : (quarterIndex + 1) % 4;
  return keepOffTheLamp(blend(ownColor, quarters[neighborIndex], 1 / 3));
}

export function colorOf(playlist) {
  const kind = kindOf(playlist);
  if (kind === 'monthly') {
    return monthColor(playlist.year, playlist.month);
  }
  if (kind === 'quarterly') {
    return quarterColorsFor(playlist.year)[playlist.quarter - 1];
  }
  if (kind === 'annual') {
    return quarterColorsFor(playlist.year)[0];
  }
  if (playlist.hue === undefined) {
    return null;
  }
  return { l: MIX_LIGHTNESS, c: MIX_CHROMA, h: playlist.hue };
}

export function stripesFor(playlist) {
  const kind = kindOf(playlist);
  if (kind === 'quarterly') {
    const firstMonth = (playlist.quarter - 1) * 3 + 1;
    return [0, 1, 2].map(offset => monthColor(playlist.year, firstMonth + offset));
  }
  if (kind === 'annual') {
    return quarterColorsFor(playlist.year);
  }
  return [];
}

export function deepToneOf(color) {
  return { l: color.l - 0.17, c: color.c * 0.95, h: color.h };
}

export function bandToneOf(color) {
  const bandTone = deepToneOf(color);
  while (contrastOf(DARK_INK, bandTone) < READABLE_CONTRAST) {
    bandTone.l += BAND_LIGHTENING_STEP;
  }
  return bandTone;
}

function inGamut(channel) {
  return Math.min(1, Math.max(0, channel));
}

function relativeLuminance(color) {
  const hueInRadians = (color.h * Math.PI) / 180;
  const a = color.c * Math.cos(hueInRadians);
  const b = color.c * Math.sin(hueInRadians);
  const long = (color.l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (color.l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (color.l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const red = inGamut(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short);
  const green = inGamut(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short);
  const blue = inGamut(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastOf(first, second) {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function trimmed(number, places) {
  return Number(number.toFixed(places));
}

export function cssColor(color) {
  return `oklch(${trimmed(color.l * 100, 1)}% ${trimmed(color.c, 3)} ${trimmed(color.h, 1)})`;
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

for (const look of Object.values(YEAR_LOOKS)) {
  checkLookLightness(look);
  checkLookPrint(look);
}
