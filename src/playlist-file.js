const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function isFilledString(value) {
  return typeof value === 'string' && value.trim() !== '';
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
