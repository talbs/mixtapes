import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectIcons } from '../tools/icons.js';

test('every wa-icon on a page is collected once, with its family', () => {
  const pages = [
    {
      content:
        '<wa-icon name="backward"></wa-icon><wa-icon family="brands" name="spotify"></wa-icon><wa-icon name="backward"></wa-icon>',
    },
  ];
  assert.deepEqual(collectIcons(pages), [
    { family: 'classic', name: 'backward' },
    { family: 'brands', name: 'spotify' },
  ]);
});
