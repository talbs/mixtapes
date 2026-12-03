import '@awesome.me/webawesome/dist/components/button/button.js';
import '@awesome.me/webawesome/dist/components/select/select.js';
import '@awesome.me/webawesome/dist/components/option/option.js';
import '@awesome.me/webawesome/dist/components/icon/icon.js';
import '@awesome.me/webawesome/dist/components/copy-button/copy-button.js';
import { registerIconLibrary } from '@awesome.me/webawesome/dist/components/icon/library.js';
import { SERVICES } from './services.js';

registerIconLibrary('services', {
  resolver: name => `../assets/icons/${name}.svg`,
});

const servicePicker = document.getElementById('service');
const searchNote = document.getElementById('search-note');
const songLinks = document.getElementById('songs').querySelectorAll('.song');

function findService(serviceId) {
  return SERVICES.find(service => service.id === serviceId);
}

function readSavedService() {
  try {
    const savedId = localStorage.getItem('service');
    return findService(savedId) ? savedId : 'spotify';
  } catch {
    return 'spotify';
  }
}

function saveService(serviceId) {
  try {
    localStorage.setItem('service', serviceId);
  } catch {
    // Storage can be blocked (private mode, site data off). The choice then lasts for this visit only.
  }
}

function pointSongsAt(serviceId) {
  const { label } = findService(serviceId);
  let hasSearchLink = false;

  for (const link of songLinks) {
    link.href = link.dataset[serviceId];
    link.querySelector('wa-icon').name = serviceId;
    link.querySelector('.opens-in').textContent = `opens in ${label} (new tab)`;

    const exactServiceIds = link.dataset.exact.split(' ');
    if (!exactServiceIds.includes(serviceId)) {
      hasSearchLink = true;
    }
  }

  searchNote.textContent = `${label} links open a search for each song.`;
  searchNote.hidden = !hasSearchLink;
}

const startingService = readSavedService();
servicePicker.value = startingService;
pointSongsAt(startingService);

servicePicker.addEventListener('change', () => {
  saveService(servicePicker.value);
  pointSongsAt(servicePicker.value);
});
