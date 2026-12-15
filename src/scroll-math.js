export function playedFraction(scrollY, scrollableHeight) {
  if (scrollableHeight <= 0) {
    return 0;
  }
  return Math.min(Math.max(scrollY / scrollableHeight, 0), 1);
}

export function rowAtPlayhead(rowTops, playheadY) {
  let row = 1;
  for (let index = 0; index < rowTops.length; index++) {
    if (rowTops[index] > playheadY) {
      break;
    }
    row = index + 1;
  }
  return row;
}
