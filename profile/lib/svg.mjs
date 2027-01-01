import { REDUCED_MOTION_CSS } from './anim.mjs';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function cleanLabelText(value) {
  return String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u20B9/g, 'INR ')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function wrapLines(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(word.slice(0, maxChars - 3) + '...');
        current = '';
      }
      if (lines.length === maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (current && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (last.length >= maxChars) {
      lines[maxLines - 1] = `${last.slice(0, maxChars - 3)}...`;
    } else if (!last.endsWith('...')) {
      lines[maxLines - 1] = `${last.slice(0, Math.max(1, maxChars - 3))}...`;
    }
  }

  return lines;
}

export function renderCardTitle(x, y, label, palette) {
  return `<g>
    <rect x="${x}" y="${y - 11}" width="10" height="10" rx="2.5" fill="${palette.accent}"/>
    <text x="${x + 18}" y="${y}" font-family="'JetBrains Mono', monospace" font-size="13" font-weight="700" letter-spacing="1.2" fill="${palette.secondary}">${esc(label.toUpperCase())}</text>
  </g>`;
}

export function renderSampleBadge(palette, cardWidth, y = 24) {
  const w = 104;
  const x = cardWidth - 28 - w;
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="22" rx="5" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
    <rect x="${x + 8}" y="${y + 7}" width="7" height="7" rx="1.5" fill="${palette.accent}"/>
    <text x="${x + 21}" y="${y + 15}" font-family="'JetBrains Mono', monospace" font-size="10.5" font-weight="600" fill="${palette.secondary}">Sample data</text>
  </g>`;
}

export function buildCardSvg({ width, height, title, palette, fontFaceCss, css, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
${fontFaceCss}
    svg { font-family: 'JetBrains Mono', monospace; }
${css}
${REDUCED_MOTION_CSS}
  </style>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" fill="${palette.card}" stroke="${palette.border}" stroke-width="1.5"/>
${body}
</svg>
`;
}
