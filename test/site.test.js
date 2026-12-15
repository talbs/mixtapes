import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Eleventy } from '@11ty/eleventy';

let distDir;

before(async () => {
  process.env.PLAYLISTS_DIR = 'test/fixtures';
  distDir = await mkdtemp(join(tmpdir(), 'mixtapes-'));
  const eleventy = new Eleventy('site', distDir, {
    configPath: 'eleventy.config.js',
    quietMode: true,
    // Only a CLI-style call lets these folders win over the ones in eleventy.config.js.
    source: 'cli',
  });
  await eleventy.write();
});

after(() => rm(distDir, { recursive: true, force: true }));

test('a hand-written file builds at its slug', async () => {
  await access(join(distDir, 'minimal', 'index.html'));
  await access(join(distDir, 'index.html'));
});

test('page text is escaped', async () => {
  const html = await readFile(join(distDir, 'escaping', 'index.html'), 'utf8');
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!html.includes('"><script>'));
  assert.ok(html.includes('Tom &amp; Jerry'));
});

test('the feed has one escaped entry per playlist', async () => {
  const feed = await readFile(join(distDir, 'feed.xml'), 'utf8');
  assert.equal(feed.match(/<entry>/g)?.length, 3);
  assert.ok(!feed.includes('<script>'));
  assert.ok(feed.includes('Tom &amp; Jerry'));
});

test('the index names the site and links out, with no script', async () => {
  const html = await readFile(join(distDir, 'index.html'), 'utf8');
  assert.match(html, /<h1[^>]*>[\s\S]*Mixtapes[\s\S]*<\/h1>/);
  assert.ok(html.includes('href="https://open.spotify.com/user/talbeaux"'));
  assert.match(html, /<a[^>]*\bhidden\b[^>]*>(<wa-icon[^>]*><\/wa-icon>)?Put one on/);
});

test('every tape is a plain link on a shelf', async () => {
  const html = await readFile(join(distDir, 'index.html'), 'utf8');
  for (const slug of ['minimal', 'escaping']) {
    assert.match(html, new RegExp(`<a[^>]*href="${slug}/"`));
  }
  assert.match(html, /<wa-details[^>]*>[\s\S]*Mixes[\s\S]*3 tapes/);
});

test('a tape with no description starts its notes with the facts', async () => {
  const html = await readFile(join(distDir, 'long-name', 'index.html'), 'utf8');
  assert.ok(!html.includes('<p class="about-tape"></p>'));
  assert.match(html, /2 songs by \d+ artists, updated/);
});

test('a long name is whole in the heading and hidden on the sticker', async () => {
  const html = await readFile(join(distDir, 'long-name', 'index.html'), 'utf8');
  const title = 'A Very Long Playlist Name That Runs Well Past What Any Sticker Could Hold';
  assert.match(html, new RegExp(`<h1[^>]*>${title}</h1>`));
  assert.match(html, /<div class="label" aria-hidden="true">/);
});

test('rows are Spotify links before any script runs', async () => {
  const html = await readFile(join(distDir, 'minimal', 'index.html'), 'utf8');
  const rows = html.match(/<a class="song"[^>]*>/g);
  assert.equal(rows.length, 2);
  for (const row of rows) {
    assert.match(row, /href="https:\/\/open\.spotify\.com\//);
    assert.match(row, /data-tidal="https:\/\/tidal\.com\//);
  }
});
