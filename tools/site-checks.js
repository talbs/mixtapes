import { readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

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
  const source = await readFile(`${SRC}page.js`, 'utf8');
  const lookups = [
    ...source.matchAll(/getElementById\('([\w-]+)'\)/g),
    ...source.matchAll(/querySelector(?:All)?\('#([\w-]+)'\)/g),
  ];
  return lookups.map(match => match[1]);
}

export async function checkPages(pages, distDir) {
  const css = await readFile(join(distDir, 'assets', 'styles.css'), 'utf8');
  const lookedUpIds = await idsPageScriptLooksUp();

  for (const { outputPath, content } of pages) {
    const strays = findThirdPartyLoads(content, css);
    if (strays.length) {
      throw new Error(`${relative(distDir, outputPath)} loads from ${strays.join(', ')}`);
    }
  }
  for (const { outputPath, content } of pages) {
    const name = relative(distDir, outputPath);
    if (name === 'index.html') {
      continue;
    }
    for (const id of lookedUpIds) {
      if (!content.includes(`id="${id}"`)) {
        throw new Error(`${name}: no #${id}, which src/page.js looks up`);
      }
    }
  }
}
