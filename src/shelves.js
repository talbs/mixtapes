import { DATED_KINDS, kindOf } from './tape-facts.js';

function compareInsideYear(a, b) {
  const kindGap = DATED_KINDS.indexOf(kindOf(a)) - DATED_KINDS.indexOf(kindOf(b));
  if (kindGap !== 0) {
    return kindGap;
  }
  return (b.quarter ?? b.month ?? 0) - (a.quarter ?? a.month ?? 0);
}

export function buildShelves(tapes) {
  const tapesByYear = new Map();
  const mixes = [];
  for (const tape of tapes) {
    if (kindOf(tape) === 'mix') {
      mixes.push(tape);
      continue;
    }
    if (!tapesByYear.has(tape.year)) {
      tapesByYear.set(tape.year, []);
    }
    tapesByYear.get(tape.year).push(tape);
  }

  const years = [...tapesByYear.keys()].sort((a, b) => b - a);
  const shelves = [];
  for (const year of years) {
    shelves.push({
      id: String(year),
      label: String(year),
      isOpen: year === years[0],
      tapes: tapesByYear.get(year).sort(compareInsideYear),
    });
  }
  if (mixes.length) {
    shelves.push({ id: 'mixes', label: 'Mixes', isOpen: true, tapes: mixes });
  }
  return shelves;
}
