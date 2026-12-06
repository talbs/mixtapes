import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPlaylistPage } from '../tools/render.js';

test('page text is escaped', () => {
  const playlist = {
    title: 'Escapes',
    slug: 'escapes',
    songs: [{ title: '"><script>alert(1)</script>', artists: ['Tom & Jerry'] }],
  };
  const html = renderPlaylistPage(playlist);
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!html.includes('"><script>'));
  assert.ok(html.includes('Tom &amp; Jerry'));
});
