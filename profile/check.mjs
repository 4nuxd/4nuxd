import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

function checkBalancedXml(svg, filename) {
  const withoutDecl = svg.replace(/<\?[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  // Check bare ampersands not part of a valid XML entity.
  const badAmp = withoutDecl.match(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/);
  if (badAmp) {
    throw new Error(`${filename}: unescaped "&" found near "${withoutDecl.slice(Math.max(0, badAmp.index - 10), badAmp.index + 20)}"`);
  }

  // Strip style text content so CSS selectors (e.g. `>`) don't confuse tag scanning.
  const stripped = withoutDecl.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '<style></style>');
  const tagRe = /<\/?([A-Za-z_][\w:.-]*)(?:\s[^<>]*?)?\s*\/?>/g;
  const stack = [];
  let match;
  while ((match = tagRe.exec(stripped)) !== null) {
    const full = match[0];
    const tag = match[1];
    if (full.startsWith('</')) {
      const top = stack.pop();
      if (top !== tag) {
        throw new Error(`${filename}: mismatched closing tag </${tag}> (expected </${top || 'EOF'}>)`);
      }
    } else if (!full.endsWith('/>')) {
      stack.push(tag);
    }
  }
  if (stack.length > 0) {
    throw new Error(`${filename}: unclosed XML tags: ${stack.join(', ')}`);
  }
}

async function validateSvg(filePath) {
  const name = path.basename(filePath);
  const content = await fs.readFile(filePath, 'utf8');

  if (!content.trimStart().startsWith('<svg') || !content.trimEnd().endsWith('</svg>')) {
    throw new Error(`${name}: must start with <svg and end with </svg>`);
  }

  checkBalancedXml(content, name);

  if (/<script\b/i.test(content) || /\son[a-z]+\s*=/i.test(content)) {
    throw new Error(`${name}: JavaScript or inline event handler is forbidden`);
  }
  if (/:hover\b/i.test(content)) {
    throw new Error(`${name}: :hover CSS selector is forbidden`);
  }
  const withoutXmlns = content.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
  if (/https?:\/\//i.test(withoutXmlns)) {
    throw new Error(`${name}: external URL reference is forbidden inside SVG`);
  }
  if (!/data:font\/woff2;base64,/.test(content)) {
    throw new Error(`${name}: missing embedded base64 JetBrains Mono font`);
  }
  if (!/@keyframes\s+/.test(content)) {
    throw new Error(`${name}: missing CSS @keyframes animation`);
  }
  if (!/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/.test(content)) {
    throw new Error(`${name}: missing prefers-reduced-motion media query`);
  }

  const durations = [...content.matchAll(/animation:[^;]*?\b(\d+(?:\.\d+)?)s\b/g)].map((m) => Number(m[1]));
  if (durations.length === 0) {
    throw new Error(`${name}: missing animation duration`);
  }
  for (const d of durations) {
    if (d < 10 || d > 14) {
      throw new Error(`${name}: animation duration ${d}s must be between 10s and 14s`);
    }
  }

  const buf = Buffer.from(content, 'utf8');
  const meta = await sharp(buf).metadata();
  if (!meta.width || !meta.height) {
    throw new Error(`${name}: librsvg could not determine SVG dimensions`);
  }
  await sharp(buf).png().toBuffer();

  return { name, width: meta.width, height: meta.height, bytes: buf.length };
}

async function validateReadme(svgNames) {
  const readme = await fs.readFile(README_PATH, 'utf8');
  const set = new Set(svgNames);

  const srcs = [...readme.matchAll(/(?:srcset|src)="(profile\/cards\/[^"]+)"/g)].map((m) => m[1]);
  if (srcs.length === 0) {
    throw new Error('README.md has no profile/cards references');
  }
  for (const rel of srcs) {
    const base = path.basename(rel);
    if (!set.has(base)) {
      throw new Error(`README.md references missing card: ${rel}`);
    }
  }

  const imgs = [...readme.matchAll(/<img\b([^>]+)>/g)];
  for (const m of imgs) {
    const attrs = m[1];
    if (!/\balt="[^"]+"/i.test(attrs)) {
      throw new Error(`README.md <img> missing non-empty alt text: ${m[0]}`);
    }
    if (!/\bwidth="(?:100%|49%|23%)"/i.test(attrs)) {
      throw new Error(`README.md <img> has unexpected width: ${m[0]}`);
    }
  }

  return imgs.length;
}

async function main() {
  const entries = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith('.svg')).sort();
  if (entries.length === 0) {
    throw new Error('No SVG files found in profile/cards');
  }

  const results = [];
  for (const file of entries) {
    const res = await validateSvg(path.join(CARDS_DIR, file));
    results.push(res);
  }

  const readmeImgs = await validateReadme(entries);
  console.log(`Validated ${results.length} SVG cards and ${readmeImgs} README <picture> blocks:`);
  for (const r of results) {
    console.log(`  OK  ${r.name.padEnd(28)} ${r.width}x${r.height}  (${(r.bytes / 1024).toFixed(1)} KB)`);
  }
}

main().catch((err) => {
  console.error('CHECK FAILED:', err.message);
  process.exit(1);
});
