import { SERVICES, linkFor, listAsText } from '../src/services.js';

const monthNames = [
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

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatSavedOn(savedOn) {
  const [year, month, day] = savedOn.split('-');
  return `${monthNames[Number(month) - 1]} ${Number(day)}, ${year}`;
}

function renderIntro(playlist) {
  const sentences = [];
  if (playlist.description) {
    sentences.push(playlist.description);
  } else if (playlist.owner) {
    sentences.push(`A playlist by ${playlist.owner}.`);
  }
  if (playlist.savedOn) {
    sentences.push(`Saved ${formatSavedOn(playlist.savedOn)}.`);
  }
  if (sentences.length === 0) {
    return '';
  }
  return `<p class="meta wa-color-text-quiet">${escapeHtml(sentences.join(' '))}</p>`;
}

function renderWholeList(playlist) {
  const wholeList = playlist.wholeList ?? {};
  const buttons = [];

  if (playlist.source) {
    buttons.push(`<wa-button href="${escapeHtml(playlist.source)}" variant="neutral" appearance="accent">
            <wa-icon slot="start" library="services" name="spotify"></wa-icon>
            Open the playlist in Spotify
          </wa-button>`);
  }
  if (wholeList.soundiiz) {
    buttons.push(
      `<wa-button href="${escapeHtml(wholeList.soundiiz)}" appearance="outlined">Add it to another service</wa-button>`
    );
  }
  for (const service of SERVICES) {
    const url = wholeList[service.id];
    if (service.id === 'spotify' || !url) {
      continue;
    }
    const label = escapeHtml(service.label);
    buttons.push(
      `<wa-button href="${escapeHtml(url)}" appearance="outlined">Open the playlist in ${label}</wa-button>`
    );
  }
  buttons.push(`<wa-copy-button value="${escapeHtml(listAsText(playlist.songs))}" tooltip="copy">
            <wa-button appearance="outlined">Copy the list as text</wa-button>
          </wa-copy-button>`);

  return `<section class="whole-list" aria-labelledby="whole-list-heading">
        <h2 id="whole-list-heading" class="wa-heading-m">Take the whole list</h2>
        <div class="actions wa-cluster wa-gap-s">
          ${buttons.join('\n          ')}
        </div>
      </section>`;
}

function renderServiceBar() {
  const options = SERVICES.map(service => {
    return `<wa-option value="${service.id}">${escapeHtml(service.label)}</wa-option>`;
  });
  return `<div class="service-bar wa-stack wa-gap-xs">
        <wa-select id="service" label="Open songs in" value="spotify">
          ${options.join('\n          ')}
        </wa-select>
        <p id="search-note" class="wa-caption-s" hidden></p>
      </div>`;
}

function renderSong(song, index) {
  const serviceLinks = [];
  const exactServiceIds = [];
  let spotifyUrl = '';
  for (const service of SERVICES) {
    const link = linkFor(song, service.id);
    serviceLinks.push(`data-${service.id}="${escapeHtml(link.url)}"`);
    if (link.isExact) {
      exactServiceIds.push(service.id);
    }
    if (service.id === 'spotify') {
      spotifyUrl = link.url;
    }
  }
  const cover = song.art
    ? `<img class="art wa-border-radius-s" src="${escapeHtml(song.art)}" alt="" loading="lazy" />`
    : '<span class="art wa-border-radius-s"></span>';

  return `<li>
          <a class="song" href="${escapeHtml(spotifyUrl)}" target="_blank" rel="noopener" ${serviceLinks.join(' ')} data-exact="${exactServiceIds.join(' ')}">
            <span class="rank wa-color-text-quiet wa-text-end" aria-hidden="true">${index + 1}</span>
            ${cover}
            <span class="wa-stack wa-gap-0"><span class="title wa-font-weight-semibold">${escapeHtml(song.title)}</span> <span class="artist wa-caption-s">${escapeHtml(song.artists.join(', '))}</span></span>
            <span class="opens-in wa-visually-hidden">opens in Spotify (new tab)</span>
            <wa-icon class="wa-color-text-quiet wa-font-size-l" library="services" name="spotify"></wa-icon>
          </a>
        </li>`;
}

export function renderPlaylistPage(playlist) {
  const pageTitle = playlist.owner ? `${playlist.title} · ${playlist.owner}` : playlist.title;
  const songRows = playlist.songs.map(renderSong);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(pageTitle)}</title>
    <link rel="stylesheet" href="../assets/styles.css" />
    <script type="module" src="../assets/page.js"></script>
  </head>
  <body>
    <main>
      <h1 class="wa-heading-3xl">${escapeHtml(playlist.title)}</h1>
      ${renderIntro(playlist)}

      ${renderWholeList(playlist)}

      ${renderServiceBar()}

      <ol id="songs" class="songs wa-list-plain" role="list">
        ${songRows.join('\n        ')}
      </ol>
    </main>
    <footer>
      <p class="wa-caption-s">Song and cover data from <a href="https://www.spotify.com">Spotify</a>.</p>
    </footer>
  </body>
</html>
`;
}

export function renderIndex(playlists) {
  const newestFirst = [...playlists].sort((a, b) => (b.savedOn ?? '').localeCompare(a.savedOn ?? ''));
  const items = newestFirst.map(playlist => {
    return `<li><a href="${escapeHtml(playlist.slug)}/">${escapeHtml(playlist.title)}</a></li>`;
  });

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Playlists</title>
    <link rel="stylesheet" href="assets/styles.css" />
  </head>
  <body>
    <main>
      <h1>Playlists</h1>
      <ul>
        ${items.join('\n        ')}
      </ul>
    </main>
  </body>
</html>
`;
}
