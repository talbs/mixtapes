import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SERVICES } from './src/services.js';
import { bundleAssets } from './tools/site-assets.js';
import { checkPages } from './tools/site-checks.js';

const BRAND_ICONS = 'node_modules/@fortawesome/fontawesome-free/svgs/brands';
const playlistsDir = process.env.PLAYLISTS_DIR ?? 'playlists';

function copyPlaylistArt(eleventyConfig) {
  const folders = readdirSync(playlistsDir, { withFileTypes: true }).filter(entry => entry.isDirectory());
  for (const folder of folders) {
    const artDir = join(playlistsDir, folder.name, 'art');
    if (existsSync(artDir)) {
      eleventyConfig.addPassthroughCopy({ [artDir]: `${folder.name}/art` });
    }
  }
}

function copyServiceIcons(eleventyConfig) {
  for (const service of SERVICES) {
    eleventyConfig.addPassthroughCopy({ [`${BRAND_ICONS}/${service.id}.svg`]: `assets/icons/${service.id}.svg` });
  }
}

export default function (eleventyConfig) {
  eleventyConfig.setTemplateFormats(['njk']);
  eleventyConfig.addGlobalData('services', SERVICES);
  copyPlaylistArt(eleventyConfig);
  copyServiceIcons(eleventyConfig);
  eleventyConfig.addWatchTarget('src/');
  eleventyConfig.addWatchTarget(playlistsDir);
  // The dev server would otherwise patch the open page in place, which puts every row back on Spotify while the dropdown still shows the visitor's service.
  eleventyConfig.setServerOptions({ domDiff: false, port: 4173 });
  eleventyConfig.on('eleventy.after', async ({ directories, results }) => {
    await bundleAssets(join(directories.output, 'assets'));
    const pages = results.filter(result => result.outputPath?.endsWith('.html'));
    await checkPages(pages, directories.output);
  });

  return { dir: { input: 'site', output: 'dist' } };
}
