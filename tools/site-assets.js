import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAttribute } from './icons.js';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

export const PAGE_SCRIPTS = ['tape', 'index'];
const SYSTEM_ICONS_MARKER = '// src/components/icon/library.system.ts';
const SYSTEM_ICONS_TO_KEEP = {
  solid: ['bars', 'check', 'chevron-down', 'chevron-left', 'chevron-right', 'xmark'],
  // circle-question is what the system library shows for a name it doesn't have.
  regular: ['copy', 'circle-xmark', 'circle-question'],
};
// Matches name=${isRtl ? "chevron-left" : "chevron-right"}, quoted or not: either name can show.
const NAME_FROM_TWO_CHOICES = /\sname="?\$\{\s*\w+\s*\?\s*"([a-z0-9-]+)"\s*:\s*"([a-z0-9-]+)"\s*\}/;

function removeUnusedSystemIcons(source) {
  const keptLines = [];
  const namesFound = new Set();
  let variant = null;
  for (const line of source.split('\n')) {
    const variantMatch = line.match(/^\s*(solid|regular): \{$/);
    if (variantMatch) {
      variant = variantMatch[1];
    } else if (/^\s*\},?$/.test(line)) {
      variant = null;
    }
    const iconName = variant && line.match(/^\s*"?([a-z-]+)"?: `/)?.[1];
    if (iconName) {
      if (!SYSTEM_ICONS_TO_KEEP[variant].includes(iconName)) {
        continue;
      }
      namesFound.add(`${variant}/${iconName}`);
    }
    keptLines.push(line);
  }
  for (const [variant, names] of Object.entries(SYSTEM_ICONS_TO_KEEP)) {
    for (const name of names) {
      if (!namesFound.has(`${variant}/${name}`)) {
        throw new Error(
          `Web Awesome: no ${variant} system icon "${name}". Remove it from SYSTEM_ICONS_TO_KEEP in tools/site-assets.js.`
        );
      }
    }
  }
  return keptLines.join('\n');
}

function isSetInCode(tag, attribute) {
  if (!new RegExp(`\\s${attribute}=`).test(tag)) {
    return false;
  }
  const value = readAttribute(tag, attribute);
  return value === undefined || value.includes('${');
}

function collectSystemIcons(source, path, systemIcons) {
  for (const [tag] of source.matchAll(/<wa-icon\b[^>]*>/g)) {
    const isLibrarySetInCode = isSetInCode(tag, 'library');
    const isSystemIcon = readAttribute(tag, 'library') === 'system';
    const twoChoices = tag.match(NAME_FROM_TWO_CHOICES);
    if (isSystemIcon && twoChoices && !isSetInCode(tag, 'variant')) {
      const variant = readAttribute(tag, 'variant') ?? 'solid';
      systemIcons.push({ name: twoChoices[1], variant }, { name: twoChoices[2], variant });
      continue;
    }
    const name = readAttribute(tag, 'name');
    const isIconSetInCode = !name || isSetInCode(tag, 'name') || isSetInCode(tag, 'variant');
    if (isLibrarySetInCode || (isSystemIcon && isIconSetInCode)) {
      throw new Error(
        `Web Awesome: ${path} picks a system icon in code (${tag}), so the trim can't tell which icons it needs. Check them by hand in tools/site-assets.js.`
      );
    }
    if (isSystemIcon) {
      systemIcons.push({ name, variant: readAttribute(tag, 'variant') ?? 'solid' });
    }
  }
}

// The system library falls back from any variant to regular, but never from regular to solid.
function isSystemIconKept({ name, variant }) {
  if (SYSTEM_ICONS_TO_KEEP.regular.includes(name)) {
    return true;
  }
  return variant !== 'regular' && SYSTEM_ICONS_TO_KEEP.solid.includes(name);
}

// Web Awesome bundles about 60 icons for its own components, and the page only needs a handful.
function keepOnlyUsedSystemIcons() {
  return {
    name: 'keep-only-used-system-icons',
    setup(build) {
      let hasFoundSystemIcons = false;
      const systemIconsInComponents = [];
      build.onLoad({ filter: /@awesome\.me[\\/]webawesome[\\/]dist[\\/].*\.js$/ }, async ({ path }) => {
        let contents = await readFile(path, 'utf8');
        collectSystemIcons(contents, path, systemIconsInComponents);
        if (contents.includes(SYSTEM_ICONS_MARKER)) {
          hasFoundSystemIcons = true;
          contents = removeUnusedSystemIcons(contents);
        }
        return { contents, loader: 'js' };
      });
      build.onEnd(() => {
        if (!hasFoundSystemIcons) {
          throw new Error(
            `Web Awesome: no module contains "${SYSTEM_ICONS_MARKER}". Update SYSTEM_ICONS_MARKER in tools/site-assets.js.`
          );
        }
        for (const icon of systemIconsInComponents) {
          if (!isSystemIconKept(icon)) {
            throw new Error(
              `Web Awesome: a component uses the ${icon.variant} system icon "${icon.name}". Add it to SYSTEM_ICONS_TO_KEEP in tools/site-assets.js.`
            );
          }
        }
      });
    },
  };
}

export async function bundleAssets(assetsDir) {
  await build({
    entryPoints: [`${SRC}styles.css`],
    bundle: true,
    minify: true,
    external: ['/assets/fonts/*'],
    outfile: join(assetsDir, 'styles.css'),
    logLevel: 'warning',
  });

  await build({
    entryPoints: PAGE_SCRIPTS.map(script => `${SRC}${script}.js`),
    bundle: true,
    minify: true,
    format: 'esm',
    external: ['/assets/icons.js'],
    outdir: assetsDir,
    logLevel: 'warning',
    plugins: [keepOnlyUsedSystemIcons()],
  });
}
