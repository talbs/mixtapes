import { readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

function findLinkedFiles(html) {
  const urls = [];
  for (const [tag] of html.matchAll(/<link\b[^>]*>/g)) {
    if (tag.includes('rel="canonical"')) {
      continue;
    }
    const href = tag.match(/\bhref="((?:https?:)?\/\/[^"]+)"/)?.[1];
    if (href) {
      urls.push(href);
    }
  }
  return urls;
}

function findThirdPartyLoads(html, css) {
  const urls = [
    ...[...html.matchAll(/\bsrc="((?:https?:)?\/\/[^"]+)"/g)].map(match => match[1]),
    ...findLinkedFiles(html),
    ...[...css.matchAll(/url\(["']?((?:https?:)?\/\/[^)"']+)/g)].map(match => match[1]),
  ];
  const hosts = urls.map(url => new URL(url, 'https://localhost').host);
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
    if (!loadsPageScript(content)) {
      continue;
    }
    const name = relative(distDir, outputPath);
    for (const id of lookedUpIds) {
      if (!content.includes(`id="${id}"`)) {
        throw new Error(`${name}: no #${id}, which src/page.js looks up`);
      }
    }
  }
}
