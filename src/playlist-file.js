import { readdirSync } from 'node:fs';

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

export function isFilledString(value) {
  return typeof value === 'string' && value.trim() !== '';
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

  const slugIssue = slugProblem(data.slug, []);
  if (slugIssue) {
    problems.push(slugIssue);
  }

  if (!isIsoDate(data.savedOn)) {
    problems.push('savedOn must be a date in YYYY-MM-DD form, like 2026-12-03.');
  }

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
  }
  return problems;
}
