import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const fontPkgDir = path.dirname(require.resolve('@fontsource/jetbrains-mono/package.json'));

let cachedFonts = null;

async function loadFonts() {
  if (cachedFonts) return cachedFonts;
  const regularPath = path.join(fontPkgDir, 'files', 'jetbrains-mono-latin-400-normal.woff2');
  const boldPath = path.join(fontPkgDir, 'files', 'jetbrains-mono-latin-700-normal.woff2');
  const [regular, bold] = await Promise.all([
    fs.readFile(regularPath),
    fs.readFile(boldPath),
  ]);
  cachedFonts = { regular, bold };
  return cachedFonts;
}

function uniqueChars(text) {
  const chars = new Set([' ']);
  for (const ch of String(text ?? '')) {
    chars.add(ch);
  }
  return [...chars].sort().join('');
}

export async function buildEmbeddedFontCss(text) {
  const { regular, bold } = await loadFonts();
  const subsetText = uniqueChars(text);
  const [subReg, subBold] = await Promise.all([
    subsetFont(regular, subsetText, { targetFormat: 'woff2' }),
    subsetFont(bold, subsetText, { targetFormat: 'woff2' }),
  ]);

  return `    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 400;
      src: url(data:font/woff2;base64,${subReg.toString('base64')}) format('woff2');
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 700;
      src: url(data:font/woff2;base64,${subBold.toString('base64')}) format('woff2');
    }`;
}
