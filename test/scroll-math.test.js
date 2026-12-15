import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playedFraction, rowAtPlayhead } from '../src/scroll-math.js';

test('the playhead row and the played fraction', () => {
  const rowTops = [100, 160, 220];
  const rows = [
    [0, 1],
    [100, 1],
    [159, 1],
    [160, 2],
    [999, 3],
  ];
  for (const [playheadY, expectedRow] of rows) {
    assert.equal(rowAtPlayhead(rowTops, playheadY), expectedRow, `playhead at ${playheadY}`);
  }
  assert.equal(playedFraction(-20, 1000), 0);
  assert.equal(playedFraction(500, 1000), 0.5);
  assert.equal(playedFraction(1500, 1000), 1);
  assert.equal(playedFraction(10, 0), 0);
});
