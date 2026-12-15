import '@awesome.me/webawesome/dist/components/button/button.js';
import '@awesome.me/webawesome/dist/components/details/details.js';
import '@awesome.me/webawesome/dist/components/divider/divider.js';
import './frame.js';

function showPutOneOnLink() {
  const putOneOnLink = document.querySelector('[data-picks-a-tape]');
  const tapeLinks = document.querySelectorAll('[data-tape]');
  if (!putOneOnLink || !tapeLinks.length) {
    return;
  }
  const pickedLink = tapeLinks[Math.floor(Math.random() * tapeLinks.length)];
  putOneOnLink.href = pickedLink.href;
  putOneOnLink.hidden = false;
}

function slotCasesWhenShelvesMove() {
  for (const shelf of document.querySelectorAll('.shelf')) {
    const tapeLinks = shelf.querySelectorAll('[data-tape]');
    for (let row = 0; row < tapeLinks.length; row++) {
      tapeLinks[row].style.setProperty('--row', row);
      tapeLinks[row].style.setProperty('--row-from-end', tapeLinks.length - 1 - row);
    }
    let isHoldingOpen = false;
    let isClearedToClose = false;
    shelf.addEventListener('wa-show', () => {
      if (isHoldingOpen) {
        return;
      }
      shelf.classList.remove('is-unracking');
      shelf.classList.add('is-racking');
    });
    // The shelf's own close would shrink it under the cases while they slide out, so it waits for them.
    shelf.addEventListener('wa-hide', async hideEvent => {
      if (isClearedToClose) {
        isClearedToClose = false;
        return;
      }
      hideEvent.preventDefault();
      if (isHoldingOpen) {
        return;
      }
      isHoldingOpen = true;
      shelf.classList.remove('is-racking');
      shelf.classList.add('is-unracking');
      const slides = shelf.getAnimations({ subtree: true });
      await Promise.allSettled(slides.map(slide => slide.finished));
      isHoldingOpen = false;
      isClearedToClose = true;
      shelf.open = false;
    });
    shelf.addEventListener('wa-after-hide', () => {
      shelf.classList.remove('is-unracking');
    });
  }
}

// Stacked, the strip sits above the rack, so it fills the slot ahead of the rack's and Tab reaches it first.
// Wide, it moves to the aside slot, which keeps it in place beside the rack.
function slotStripForWidth() {
  const strip = document.querySelector('.strip');
  const isWide = window.matchMedia('(width >= 62rem)');
  function placeStrip() {
    strip.slot = isWide.matches ? 'aside' : 'main-header';
  }
  placeStrip();
  isWide.addEventListener('change', placeStrip);
}

slotStripForWidth();
showPutOneOnLink();
slotCasesWhenShelvesMove();
