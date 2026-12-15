import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { SERVICES } from '../src/services.js';

// The Font Awesome release Web Awesome 3.16 asks for.
const ICON_RELEASE = '7.3.0';
const CACHE_FOLDER = join('.cache/icons', ICON_RELEASE);
const API_URL = 'https://api.fontawesome.com';
const ICON_NAME_PATTERN = /^[a-z0-9-]+$/;
const FAMILY_STYLES = {
  classic: '{ family: CLASSIC, style: SOLID }',
  brands: '{ family: CLASSIC, style: BRANDS }',
  sharp: '{ family: SHARP, style: SOLID }',
};

// The page script swaps each song's icon to the chosen service, so no built page names these.
const ICONS_ONLY_SCRIPTS_ASK_FOR = SERVICES.map(service => ({ family: 'brands', name: service.id }));

export function readAttribute(tag, attribute) {
  return tag.match(new RegExp(`\\s${attribute}="([^"]*)"`))?.[1];
}

function keyOf(icon) {
  return `${icon.family}/${icon.name}`;
}

function listDistinct(icons) {
  const iconsByKey = new Map();
  for (const icon of icons) {
    const key = keyOf(icon);
    if (!iconsByKey.has(key)) {
      iconsByKey.set(key, icon);
    }
  }
  return [...iconsByKey.values()];
}

export function collectIcons(pages) {
  const icons = [];
  for (const { content } of pages) {
    for (const [tag] of content.matchAll(/<wa-icon\b[^>]*>/g)) {
      const name = readAttribute(tag, 'name');
      // Web Awesome's own system icons are bundled with its components, not fetched.
      const isFromAnotherLibrary = readAttribute(tag, 'library') !== undefined;
      if (!name || isFromAnotherLibrary) {
        continue;
      }
      icons.push({ family: readAttribute(tag, 'family') ?? 'classic', name });
    }
  }
  return listDistinct(icons);
}

function describeFamilyStyle(family) {
  const familyStyle = FAMILY_STYLES[family];
  if (!familyStyle) {
    throw new Error(`Icons: the build doesn't know how to ask the API for the "${family}" family`);
  }
  return familyStyle;
}

async function requestAccessToken(apiToken) {
  const response = await fetch(`${API_URL}/token`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiToken}` },
  });
  if (!response.ok) {
    throw new Error(`Icons: Font Awesome turned down the API token (${response.status})`);
  }
  const { access_token: accessToken } = await response.json();
  return accessToken;
}

async function fetchIcons(icons, apiToken) {
  const fields = [];
  for (const [index, icon] of icons.entries()) {
    if (!ICON_NAME_PATTERN.test(icon.name)) {
      throw new Error(`Icons: "${icon.name}" isn't an icon name`);
    }
    const filter = `{ familyStyles: [${describeFamilyStyle(icon.family)}] }`;
    fields.push(`i${index}: icon(name: "${icon.name}") { svgs(filter: ${filter}) { html } }`);
  }
  const query = `{ release(version: "${ICON_RELEASE}") { ${fields.join(' ')} } }`;
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await requestAccessToken(apiToken)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  if (!response.ok) {
    throw new Error(`Icons: the Font Awesome API answered ${response.status}`);
  }
  const { data, errors } = await response.json();
  if (errors?.length) {
    throw new Error(`Icons: the Font Awesome API said ${errors.map(error => error.message).join('; ')}`);
  }
  const svgs = icons.map((icon, index) => data.release[`i${index}`]?.svgs?.[0]?.html);
  const missingKeys = icons.filter((icon, index) => !svgs[index]).map(keyOf);
  if (missingKeys.length > 0) {
    throw new Error(`Icons: Font Awesome has no ${missingKeys.join(', ')}`);
  }
  return svgs;
}

function cachePathOf(icon) {
  return join(CACHE_FOLDER, icon.family, `${icon.name}.svg`);
}

async function cacheIcons(icons) {
  const uncachedIcons = icons.filter(icon => !existsSync(cachePathOf(icon)));
  if (uncachedIcons.length === 0) {
    return;
  }
  const apiToken = process.env.FONTAWESOME_API_TOKEN;
  if (!apiToken) {
    const uncachedKeys = uncachedIcons.map(keyOf).join(', ');
    throw new Error(`Icons: FONTAWESOME_API_TOKEN isn't set, and these aren't cached: ${uncachedKeys}`);
  }
  const svgs = await fetchIcons(uncachedIcons, apiToken);
  for (const [index, icon] of uncachedIcons.entries()) {
    await mkdir(dirname(cachePathOf(icon)), { recursive: true });
    await writeFile(cachePathOf(icon), svgs[index]);
  }
}

export async function writeIcons(pages, assetsDir) {
  const icons = listDistinct([...collectIcons(pages), ...ICONS_ONLY_SCRIPTS_ASK_FOR]);
  await cacheIcons(icons);
  const svgsByKey = {};
  for (const icon of icons) {
    svgsByKey[keyOf(icon)] = await readFile(cachePathOf(icon), 'utf8');
  }
  await mkdir(assetsDir, { recursive: true });
  await writeFile(join(assetsDir, 'icons.js'), `export default ${JSON.stringify(svgsByKey)};\n`);
}
