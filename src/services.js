export const SERVICES = [
  { id: 'spotify', label: 'Spotify', searchUrl: 'https://open.spotify.com/search/' },
  { id: 'apple', label: 'Apple Music', searchUrl: 'https://music.apple.com/us/search?term=' },
  { id: 'youtube', label: 'YouTube Music', searchUrl: 'https://music.youtube.com/search?q=' },
  { id: 'deezer', label: 'Deezer', searchUrl: 'https://www.deezer.com/search/' },
  { id: 'tidal', label: 'Tidal', searchUrl: 'https://tidal.com/search?q=' },
];

const trailingCreditParenthetical = /\s*\((feat\.|with|from)\s[^()]*\)$/i;

export function withoutCredit(title) {
  return title.replace(trailingCreditParenthetical, '');
}

function cleanTitle(title) {
  const tagStart = title.indexOf(' - ');
  const titleWithoutTag = tagStart === -1 ? title : title.slice(0, tagStart);
  return withoutCredit(titleWithoutTag);
}

export function searchText(song) {
  return `${song.artists.join(' ')} ${cleanTitle(song.title)}`;
}

export function findService(serviceId) {
  return SERVICES.find(service => service.id === serviceId);
}

export function linkFor(song, serviceId) {
  const exactUrl = song.links?.[serviceId];
  if (exactUrl) {
    return { url: exactUrl, isExact: true };
  }

  const service = findService(serviceId);
  let query = searchText(song);
  // Deezer shows a not-found page when the search path contains an encoded slash (%2F).
  if (serviceId === 'deezer') {
    query = query.replaceAll('/', ' ');
  }
  return { url: service.searchUrl + encodeURIComponent(query), isExact: false };
}

export function songLabel(song) {
  return `${song.artists.join(', ')} - ${song.title}`;
}

export function listAsText(songs) {
  const lines = songs.map((song, index) => `${index + 1}. ${songLabel(song)}`);
  return lines.join('\n');
}
