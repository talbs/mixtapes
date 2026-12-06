import { readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

function findThirdPartyLoads(html, css, siteHost) {
  const urls = [
    ...[...html.matchAll(/\bsrc="((?:https?:)?\/\/[^"]+)"/g)].map(match => match[1]),
    ...[...html.matchAll(/<link\b[^>]*\bhref="((?:https?:)?\/\/[^"]+)"/g)].map(match => match[1]),
    ...[...css.matchAll(/url\(["']?((?:https?:)?\/\/[^)"']+)/g)].map(match => match[1]),
  ];
  const hosts = urls.map(url => new URL(url, 'https://localhost').host).filter(host => host !== siteHost);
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

function loadsPageScript(html) {
  return /<script\b[^>]*\bsrc="[^"]*\/page\.js"/.test(html);
}

export async function checkPages(pages, distDir, siteUrl) {
  const css = await readFile(join(distDir, 'assets', 'styles.css'), 'utf8');
  const lookedUpIds = await idsPageScriptLooksUp();
  const siteHost = new URL(siteUrl).host;

  for (const { outputPath, content } of pages) {
    const name = relative(distDir, outputPath);
    const strays = findThirdPartyLoads(content, css, siteHost);
    if (strays.length) {
      throw new Error(`${name} loads from ${strays.join(', ')}`);
    }
    if (!loadsPageScript(content)) {
      continue;
    }
    for (const id of lookedUpIds) {
      if (!content.includes(`id="${id}"`)) {
        throw new Error(`${name}: no #${id}, which src/page.js looks up`);
      }
    }
  }
}
