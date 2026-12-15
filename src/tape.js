import '@awesome.me/webawesome/dist/components/button/button.js';
import '@awesome.me/webawesome/dist/components/radio-group/radio-group.js';
import '@awesome.me/webawesome/dist/components/radio/radio.js';
import '@awesome.me/webawesome/dist/components/tooltip/tooltip.js';
import '@awesome.me/webawesome/dist/components/relative-time/relative-time.js';
import './frame.js';
import { findService } from './services.js';
import { playedFraction, rowAtPlayhead } from './scroll-math.js';

const servicePicker = document.getElementById('service');
const songLinks = document.getElementById('songs').querySelectorAll('.song');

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
  for (const link of songLinks) {
    const isSearch = !link.dataset.exact.split(' ').includes(serviceId);
    link.href = link.dataset[serviceId];
    link.toggleAttribute('data-search', isSearch);
    const [shownVerb, spokenVerb] = isSearch ? ['Search', 'searches'] : ['Open in', 'opens in'];
    link.querySelector('.opens-label').textContent = `${shownVerb} ${label}`;
    link.querySelector('.opens-in').textContent = `${spokenVerb} ${label} (new tab)`;
  }
}

const startingService = readSavedService();
servicePicker.value = startingService;
pointSongsAt(startingService);

servicePicker.addEventListener('change', () => {
  // The chosen key latches only when a person picks it, not when the page starts on the saved service.
  servicePicker.setAttribute('data-picked', '');
  saveService(servicePicker.value);
  pointSongsAt(servicePicker.value);
});

const copyKey = document.getElementById('copy');
const copyLabels = copyKey.querySelector('.copy-labels');
const copyStatus = document.getElementById('copy-status');
let copyLabelTimer;

function showCopyLabel(labelName) {
  for (const label of copyLabels.children) {
    label.toggleAttribute('data-shown', label.dataset.label === labelName);
  }
  copyStatus.textContent = labelName === 'ready' ? '' : copyLabels.querySelector('[data-shown]').textContent;
}

copyKey.addEventListener('click', async () => {
  clearTimeout(copyLabelTimer);
  try {
    await navigator.clipboard.writeText(copyKey.dataset.list);
    showCopyLabel('copied');
  } catch {
    showCopyLabel('failed');
  }
  copyLabelTimer = setTimeout(() => showCopyLabel('ready'), 2000);
});

const root = document.documentElement;
const rig = document.querySelector('.rig');
const bay = rig.querySelector('.bay');
const keybed = rig.querySelector('.keybed');
const liner = rig.querySelector('.liner');
const take = rig.querySelector('.take');
const listTitle = document.querySelector('.list-title');
const songRows = document.getElementById('songs').children;
const isWide = window.matchMedia('(width >= 62rem)');
const prefersLessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const TAPE_IN_PAST = 4;
const PIN_RUN_UP = 120;

// Each wheel is a strip of digits, 0 to 9 and a spare 0, so 9 can roll forward to 0 without spinning back.
const WHEEL_DIGITS = '01234567890';
const SPARE_ZERO = 10;

function buildCounterWheels() {
  const wheels = [];
  for (const wheel of rig.querySelectorAll('.counter .wheel')) {
    const slot = document.createElement('span');
    const strip = document.createElement('span');
    slot.className = 'slot';
    strip.className = 'wheel-strip';
    for (const digit of WHEEL_DIGITS) {
      const cell = document.createElement('span');
      cell.textContent = digit;
      strip.append(cell);
    }
    strip.addEventListener('transitionend', () => {
      if (strip.style.getPropertyValue('--at') === String(SPARE_ZERO)) {
        jumpWheel(strip, 0);
      }
    });
    const digit = Number(wheel.textContent);
    slot.append(strip);
    wheel.replaceChildren(slot);
    jumpWheel(strip, digit);
    wheels.push({ strip, digit });
  }
  return wheels;
}

function jumpWheel(strip, position) {
  strip.classList.add('is-jumping');
  strip.style.setProperty('--at', position);
  strip.getBoundingClientRect();
  strip.classList.remove('is-jumping');
}

const counterWheels = buildCounterWheels();

function showCount(count) {
  const digits = String(count).padStart(3, '0');
  for (let place = 0; place < counterWheels.length; place++) {
    const wheel = counterWheels[place];
    const nextDigit = Number(digits[place]);
    if (nextDigit === wheel.digit) {
      continue;
    }
    const isRollingOver = wheel.digit === 9 && nextDigit === 0;
    const isRollingBackUnder = wheel.digit === 0 && nextDigit === 9;
    if (isRollingBackUnder) {
      jumpWheel(wheel.strip, SPARE_ZERO);
    }
    wheel.strip.style.setProperty('--at', isRollingOver ? SPARE_ZERO : nextDigit);
    wheel.digit = nextDigit;
  }
}

let rowPageTops = [];
let pinnedTop = 0;
let widePlayheadY = 0;

// Everything here moves only when the layout changes, so it is measured then, not on every scroll.
function measurePieces() {
  root.style.setProperty('--bay-height', `${bay.getBoundingClientRect().height}px`);
  root.style.setProperty('--keybed-height', `${keybed.getBoundingClientRect().height}px`);
  rig.closest('main').style.setProperty('--liner-overhang', `${measureLinerOverhang()}px`);
  rowPageTops = [];
  for (const row of songRows) {
    rowPageTops.push(row.getBoundingClientRect().top + window.scrollY);
  }
  pinnedTop = parseFloat(getComputedStyle(keybed).insetBlockStart) || 0;
  // Wide, the playhead sits two gutters down: level with the top of the list at the page's start.
  widePlayheadY = parseFloat(getComputedStyle(listTitle.closest('.side')).paddingBlockStart) * 2;
}

// The liner notes hang over the keys while they're hidden. A long description can hang past the last key,
// so the page leaves that much room after the player. Sizes, not screen positions: the pieces may be stuck in place.
function measureLinerOverhang() {
  const linerBottomInBay = bay.clientTop + liner.offsetTop + liner.offsetHeight;
  const rowGap = parseFloat(getComputedStyle(rig).rowGap) || 0;
  const keysBelowBay = rowGap * 2 + keybed.offsetHeight + take.offsetHeight;
  return Math.max(0, linerBottomInBay - bay.offsetHeight - keysBelowBay);
}

let rowAtPlayheadNow = null;
let isMeasureQueued = false;

function measureScroll() {
  isMeasureQueued = false;
  const scrollY = window.scrollY;
  const played = playedFraction(scrollY, root.scrollHeight - window.innerHeight);

  let pin = 0;
  let isHeadingGone = false;
  let playheadY = widePlayheadY;
  if (!isWide.matches) {
    const distanceLeft = bay.getBoundingClientRect().bottom - pinnedTop;
    pin = scrollY > 0 ? Math.min(Math.max(1 - distanceLeft / PIN_RUN_UP, 0), 1) : 0;
    const takeBottom = take.getBoundingClientRect().bottom;
    isHeadingGone = listTitle.getBoundingClientRect().bottom <= takeBottom;
    playheadY = takeBottom;
  }
  const isAtTheEnd = played > 0.999;
  const rowNumber = isAtTheEnd ? songRows.length : rowAtPlayhead(rowPageTops, scrollY + playheadY);

  // With reduced motion, what scrolling moves jumps between its two end states.
  const shownPlayed = prefersLessMotion.matches ? Math.round(played) : played;
  const shownPin = prefersLessMotion.matches ? Math.round(pin) : pin;
  rig.style.setProperty('--played', shownPlayed.toFixed(4));
  rig.style.setProperty('--pin', shownPin.toFixed(4));
  root.toggleAttribute('data-pinning', shownPin > 0);
  root.toggleAttribute('data-named', isHeadingGone);
  const tapeState = scrollY > TAPE_IN_PAST ? 'in' : 'out';
  if (root.dataset.tape !== tapeState) {
    root.dataset.tape = tapeState;
  }

  const row = songRows[rowNumber - 1];
  if (row && row !== rowAtPlayheadNow) {
    rowAtPlayheadNow?.removeAttribute('data-now');
    row.setAttribute('data-now', '');
    rowAtPlayheadNow = row;
    showCount(rowNumber);
  }
}

function queueMeasureScroll() {
  if (!isMeasureQueued) {
    isMeasureQueued = true;
    requestAnimationFrame(measureScroll);
  }
}

// The page starts in whatever state its scroll calls for, without playing the tape going in or out.
// It waits for wa-page's first render: until then nothing inside it is laid out, so every row measures at 0.
async function settleStartingState() {
  await document.querySelector('wa-page').updateComplete;
  measurePieces();
  measureScroll();
  // Reading a style makes the browser start the animations the new state calls for, so they can be finished.
  getComputedStyle(rig.querySelector('.cassette')).animationName;
  for (const animation of rig.getAnimations({ subtree: true })) {
    animation.finish();
  }
}

settleStartingState().then(() => {
  window.addEventListener('scroll', queueMeasureScroll, { passive: true });
  window.addEventListener('resize', () => {
    measurePieces();
    queueMeasureScroll();
  });
});

function wireRewindKeys() {
  for (const rewindKey of document.querySelectorAll('[data-rewind]')) {
    rewindKey.addEventListener('click', event => {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: prefersLessMotion.matches ? 'instant' : 'smooth' });
      // Let go of the key, or the player would stay loaded because something inside it still has focus.
      document.activeElement?.blur();
    });
  }
}

wireRewindKeys();

function wireRowGlider() {
  const list = document.getElementById('songs');
  const side = list.closest('.side');
  const glider = document.createElement('div');
  glider.className = 'row-glider';
  glider.hidden = true;
  list.before(glider);

  function moveGliderTo(row) {
    const isFirstMove = glider.hidden;
    const rowBox = row.getBoundingClientRect();
    const sideBox = side.getBoundingClientRect();
    glider.classList.toggle('can-glide', !isFirstMove);
    glider.hidden = false;
    glider.style.setProperty('--glider-left', `${rowBox.left - sideBox.left}px`);
    glider.style.setProperty('--glider-top', `${rowBox.top - sideBox.top}px`);
    glider.style.setProperty('--glider-width', `${rowBox.width}px`);
    glider.style.setProperty('--glider-height', `${rowBox.height}px`);
  }

  list.addEventListener('pointerover', event => {
    const row = event.target.closest('.song');
    if (row && event.pointerType !== 'touch') {
      moveGliderTo(row);
    }
  });
  list.addEventListener('focusin', event => {
    const row = event.target.closest('.song');
    if (row?.matches(':focus-visible')) {
      moveGliderTo(row);
    }
  });
  list.addEventListener('pointerleave', () => {
    if (!list.contains(document.activeElement)) {
      glider.hidden = true;
    }
  });
  list.addEventListener('focusout', () => {
    if (!list.matches(':hover')) {
      glider.hidden = true;
    }
  });
  list.classList.add('has-glider');
}

wireRowGlider();

function fitTapeName() {
  const title = rig.querySelector('.tape-title');
  const name = title.querySelector('.tape-name');
  // Read from layout, not from what is drawn: the cassette may be tilted, and a tilted box measures wider.
  const titleStyle = getComputedStyle(title);
  const roomForName =
    title.clientWidth - parseFloat(titleStyle.paddingInlineStart) - parseFloat(titleStyle.paddingInlineEnd);
  name.style.flex = 'none';
  name.style.inlineSize = 'max-content';
  const nameWidth = name.offsetWidth;
  name.style.flex = '';
  name.style.inlineSize = '';
  title.toggleAttribute('data-two-lines', nameWidth > roomForName);
}

document.fonts.ready.then(() => {
  fitTapeName();
  measurePieces();
});
