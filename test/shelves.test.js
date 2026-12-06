import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildShelves } from '../src/shelves.js';

test('shelves run newest year first, then mixes', () => {
  const tapes = [
    { title: 'Mix', kind: 'mix' },
    { title: 'Jan', kind: 'monthly', year: 2026, month: 1 },
    { title: 'Feb', kind: 'monthly', year: 2026, month: 2 },
    { title: 'Q1', kind: 'quarterly', year: 2026, quarter: 1 },
    { title: 'Top', kind: 'annual', year: 2026 },
    { title: 'Dec', kind: 'monthly', year: 2025, month: 12 },
  ];
  const shelves = buildShelves(tapes);
  assert.deepEqual(
    shelves.map(shelf => [shelf.label, shelf.isOpen]),
    [
      ['2026', true],
      ['2025', false],
      ['Mixes', true],
    ]
  );
  assert.deepEqual(
    shelves[0].tapes.map(tape => tape.title),
    ['Top', 'Q1', 'Feb', 'Jan']
  );
});
