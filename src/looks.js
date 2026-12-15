const ARCADE = {
  name: 'Arcade',
  quarters: [
    { l: 0.74, c: 0.15, h: 250 },
    { l: 0.83, c: 0.17, h: 150 },
    { l: 0.8, c: 0.17, h: 60 },
    { l: 0.68, c: 0.2, h: 15 },
  ],
};

export const YEAR_LOOKS = { 2026: ARCADE };

const LOOK_FOR_UNPLANNED_YEARS = ARCADE;

export function lookFor(year) {
  return YEAR_LOOKS[year] ?? LOOK_FOR_UNPLANNED_YEARS;
}
