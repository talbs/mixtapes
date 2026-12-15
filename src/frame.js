import '@awesome.me/webawesome/dist/components/page/page.js';
import '@awesome.me/webawesome/dist/components/dialog/dialog.js';
import '@awesome.me/webawesome/dist/components/icon/icon.js';
import { registerIconLibrary } from '@awesome.me/webawesome/dist/components/icon/library.js';
import defaultLibrary from '@awesome.me/webawesome/dist/components/icon/library.default.js';
import icons from '/assets/icons.js';

registerIconLibrary('default', {
  resolver: (name, family) => {
    const svg = icons[`${family || 'classic'}/${name}`];
    return svg ? `data:image/svg+xml,${encodeURIComponent(svg)}` : '';
  },
  mutator: defaultLibrary.mutator,
});

function openDialogsFromLinks() {
  for (const opener of document.querySelectorAll('[data-opens]')) {
    opener.addEventListener('click', event => {
      event.preventDefault();
      document.getElementById(opener.dataset.opens).open = true;
    });
    opener.hidden = false;
  }
}

openDialogsFromLinks();
