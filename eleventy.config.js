import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import Image from '@11ty/eleventy-img';
import { playlistsDir } from './src/playlist-file.js';
import { SERVICES } from './src/services.js';
import { buildShelves } from './src/shelves.js';
import { writeIcons } from './tools/icons.js';
import { bundleAssets } from './tools/site-assets.js';
import { checkPages } from './tools/site-checks.js';
import site from './site/_data/site.json' with { type: 'json' };

if (existsSync('.env')) {
  process.loadEnvFile();
}

// Twice --art-size in src/styles.css, so covers stay sharp on high-density screens.
const ART_WIDTH = 96;

function addCoverArt(eleventyConfig) {
  eleventyConfig.addAsyncShortcode('coverArt', async function (file) {
    const metadata = await Image(file, {
      widths: [ART_WIDTH],
      formats: ['webp'],
      outputDir: join(dirname(this.page.outputPath), 'art'),
      urlPath: 'art/',
    });
    return Image.generateHTML(metadata, { alt: '', class: 'art wa-border-radius-s', loading: 'lazy' });
  });
}

function copyFonts(eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ 'site/assets/open-fonts': 'assets/fonts', 'site/assets/fonts': 'assets/fonts' });
}

export default function (eleventyConfig) {
  eleventyConfig.setTemplateFormats(['njk']);
  eleventyConfig.addGlobalData('services', SERVICES);
  eleventyConfig.addFilter('shelves', buildShelves);
  addCoverArt(eleventyConfig);
  copyFonts(eleventyConfig);
  eleventyConfig.addWatchTarget('src/');
  eleventyConfig.addWatchTarget(playlistsDir());
  // The dev server would otherwise patch the open page in place, which puts every row back on Spotify while the dropdown still shows the visitor's service.
  eleventyConfig.setServerOptions({ domDiff: false, port: 4173 });
  eleventyConfig.on('eleventy.after', async ({ directories, results }) => {
    await bundleAssets(join(directories.output, 'assets'));
    const pages = results.filter(result => result.outputPath?.endsWith('.html'));
    await writeIcons(pages, join(directories.output, 'assets'));
    await checkPages(pages, directories.output, site.url);
  });

  return { dir: { input: 'site', output: 'dist' } };
}
