import { build } from 'esbuild';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

export async function bundleAssets(assetsDir) {
  await build({
    entryPoints: [`${SRC}styles.css`],
    bundle: true,
    minify: true,
    outfile: join(assetsDir, 'styles.css'),
    logLevel: 'warning',
  });

  await build({
    entryPoints: [`${SRC}page.js`],
    bundle: true,
    minify: true,
    format: 'esm',
    outfile: join(assetsDir, 'page.js'),
    logLevel: 'warning',
  });
}
