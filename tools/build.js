import { build } from 'esbuild';
import { access, copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICES } from '../src/services.js';
import { validatePlaylist } from '../src/playlist-file.js';
import { renderIndex, renderPlaylistPage } from './render.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = `${ROOT}src/`;
const BRAND_ICONS = `${ROOT}node_modules/@fortawesome/fontawesome-free/svgs/brands/`;

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function readPlaylist(folderPath, folderName) {
  const filePath = join(folderPath, 'playlist.json');
  let playlist;
  try {
    playlist = JSON.parse(await readFile(filePath, 'utf8'));
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    throw new Error(`${filePath}: ${error.message}`);
  }
  const problems = validatePlaylist(playlist);
  if (problems.length) {
    throw new Error(`${filePath}:\n  ${problems.join('\n  ')}`);
  }
  if (playlist.slug !== folderName) {
    throw new Error(`${filePath}: slug "${playlist.slug}" does not match its folder "${folderName}"`);
  }
  return playlist;
}

async function bundleAssets(assetsDir) {
  await build({
    entryPoints: [`${SRC}styles.css`],
    bundle: true,
    minify: true,
    outfile: join(assetsDir, 'styles.css'),
    logLevel: 'warning',
  });

  const pageScript = `${SRC}page.js`;
  if (!(await exists(pageScript))) {
    console.warn('build: no src/page.js yet, skipping the page script');
    return;
  }
  await build({
    entryPoints: [pageScript],
    bundle: true,
    minify: true,
    format: 'esm',
    outfile: join(assetsDir, 'page.js'),
    logLevel: 'warning',
  });
}

async function copyServiceIcons(assetsDir) {
  const iconsDir = join(assetsDir, 'icons');
  await mkdir(iconsDir, { recursive: true });
  for (const service of SERVICES) {
    await copyFile(`${BRAND_ICONS}${service.id}.svg`, join(iconsDir, `${service.id}.svg`));
  }
}

function findThirdPartyLoads(html, css) {
  const loads = [
    ...html.matchAll(/\bsrc="((?:https?:)?\/\/[^"]+)"/g),
    ...html.matchAll(/<link\b[^>]*\bhref="((?:https?:)?\/\/[^"]+)"/g),
    ...css.matchAll(/url\(["']?((?:https?:)?\/\/[^)"']+)/g),
  ];
  const hosts = loads.map(match => new URL(match[1], 'https://localhost').host);
  return [...new Set(hosts)];
}

async function idsPageScriptLooksUp() {
  const pageScript = `${SRC}page.js`;
  if (!(await exists(pageScript))) {
    return [];
  }
  const source = await readFile(pageScript, 'utf8');
  const lookups = [
    ...source.matchAll(/getElementById\('([\w-]+)'\)/g),
    ...source.matchAll(/querySelector(?:All)?\('#([\w-]+)'\)/g),
  ];
  return lookups.map(match => match[1]);
}

async function checkPages(pages, distDir) {
  const css = await readFile(join(distDir, 'assets', 'styles.css'), 'utf8');
  const lookedUpIds = await idsPageScriptLooksUp();

  for (const [name, html] of pages) {
    const strays = findThirdPartyLoads(html, css);
    if (strays.length) {
      throw new Error(`${name} loads from ${strays.join(', ')}`);
    }
  }
  for (const [name, html] of pages) {
    if (name === 'index.html') {
      continue;
    }
    for (const id of lookedUpIds) {
      if (!html.includes(`id="${id}"`)) {
        throw new Error(`${name}: no #${id}, which src/page.js looks up`);
      }
    }
  }
}

export async function buildSite({ playlistsDir, distDir }) {
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });

  const folders = (await readdir(playlistsDir, { withFileTypes: true }))
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();

  const playlists = [];
  const pages = [];
  for (const folderName of folders) {
    const folderPath = join(playlistsDir, folderName);
    if (!(await exists(join(folderPath, 'playlist.json')))) {
      console.warn(`build: skipping ${folderPath}, it has no playlist.json`);
      continue;
    }
    const playlist = await readPlaylist(folderPath, folderName);
    const pageDir = join(distDir, playlist.slug);
    const html = renderPlaylistPage(playlist);
    await mkdir(pageDir, { recursive: true });
    await writeFile(join(pageDir, 'index.html'), html);
    if (await exists(join(folderPath, 'art'))) {
      await cp(join(folderPath, 'art'), join(pageDir, 'art'), { recursive: true });
    }
    playlists.push(playlist);
    pages.push([`${playlist.slug}/index.html`, html]);
  }

  const indexHtml = renderIndex(playlists);
  await writeFile(join(distDir, 'index.html'), indexHtml);
  pages.push(['index.html', indexHtml]);

  const assetsDir = join(distDir, 'assets');
  await bundleAssets(assetsDir);
  await copyServiceIcons(assetsDir);
  await checkPages(pages, distDir);

  return playlists.map(playlist => playlist.slug);
}

if (import.meta.main) {
  const playlistsFlag = process.argv.indexOf('--playlists');
  const playlistsDir = playlistsFlag === -1 ? `${ROOT}playlists` : process.argv[playlistsFlag + 1];
  const slugs = await buildSite({ playlistsDir, distDir: `${ROOT}dist` });
  console.log(`built ${slugs.join(', ')}`);
}
