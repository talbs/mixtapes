import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSite } from '../tools/build.js';

test('a hand-written file builds at its slug', async t => {
  const distDir = await mkdtemp(join(tmpdir(), 'playlist-page-'));
  t.after(() => rm(distDir, { recursive: true, force: true }));

  const slugs = await buildSite({ playlistsDir: 'test/fixtures', distDir });

  assert.deepEqual(slugs, ['minimal']);
  await access(join(distDir, 'minimal', 'index.html'));
  await access(join(distDir, 'index.html'));
});
