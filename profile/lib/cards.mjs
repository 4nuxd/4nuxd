import crypto from 'node:crypto';
import { buildFadeKeyframes, buildPopKeyframes } from './anim.mjs';
import { renderIconGroup } from './icons.mjs';
import { buildPixelWordMask } from './pixel-font.mjs';
import { buildCardSvg, cleanLabelText, esc, renderCardTitle, renderSampleBadge, wrapLines } from './svg.mjs';

function seededUnit(a, b, c = 1) {
  const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function formatDateLabel(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatMonthShort(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
}

function languageDotColor(lang, palette) {
  const map = {
    Python: palette.accentStrong,
    PowerShell: palette.accent,
    TypeScript: palette.accent,
    JavaScript: palette.squares[2],
    Shell: palette.squares[3],
    Bash: palette.squares[3],
    Rust: palette.accentStrong,
    PHP: palette.squares[2],
  };
  return map[lang] || palette.accent;
}

/* -------------------------------------------------------------------------- */
/* 1. Header Card (1280 x 420)                                                */
/* -------------------------------------------------------------------------- */
export function renderHeaderCard({ config, palette, portraitGrid, fontFaceCss }) {
  const W = 1280;
  const H = 420;
  const durationSec = 12;

  // Left: 40x40 portrait grid
  const pX0 = 42;
  const pY0 = 41;
  const pCell = 7;
  const pPitch = 8.5;
  const pRects = [];

  for (let y = 0; y < 40; y += 1) {
    for (let x = 0; x < 40; x += 1) {
      const bucket = portraitGrid[y]?.[x] ?? 0;
      let fill = palette.empty;
      if (bucket > 0) {
        const idx =
          palette.mode === 'light'
            ? Math.max(0, Math.min(6, 7 - bucket))
            : Math.max(0, Math.min(6, bucket - 1));
        fill = palette.portraitShades[idx];
      }
      const animBucket = Math.min(23, Math.floor(((x + y) / 78) * 23.99));
      const rx = +(pX0 + x * pPitch).toFixed(1);
      const ry = +(pY0 + y * pPitch).toFixed(1);
      pRects.push(
        `<rect class="pt-${animBucket}" x="${rx}" y="${ry}" width="${pCell}" height="${pCell}" rx="1.6" fill="${fill}"/>`,
      );
    }
  }

  // Right: 5x7 pixel name on 44x11 contribution graph grid
  const cols = 44;
  const rows = 11;
  const gX0 = 424;
  const gY0 = 44;
  const gCell = 14.5;
  const gPitch = 18.5;
  const mask = buildPixelWordMask(config.headerName || config.username, cols, rows);

  let minNameCol = cols;
  let maxNameCol = 0;
  for (const key of mask) {
    const c = Number(key.split(',')[0]);
    if (c < minNameCol) minNameCol = c;
    if (c > maxNameCol) maxNameCol = c;
  }
  const colSpan = Math.max(1, maxNameCol - minNameCol);
  const sweepColor = palette.mode === 'dark' ? '#FFF1EE' : '#FF7670';

  const gRects = [];
  const nameKeyframes = [];
  const usedNameRules = new Set();

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const rx = +(gX0 + c * gPitch).toFixed(1);
      const ry = +(gY0 + r * gPitch).toFixed(1);
      const randRoll = seededUnit(c + 1, r + 1, 7);
      const randLvl = randRoll < 0.58 ? 0 : randRoll < 0.85 ? 1 : 2;
      const randFill = palette.squares[randLvl];
      const isName = mask.has(`${c},${r}`);

      if (!isName) {
        const b = Math.min(7, Math.floor((c / (cols - 1)) * 7.99));
        gRects.push(
          `<rect class="bg-${b}" x="${rx}" y="${ry}" width="${gCell}" height="${gCell}" rx="3.2" fill="${randFill}"/>`,
        );
      } else {
        const normC = (c - minNameCol) / colSpan;
        const ruleKey = `${c}-${randLvl}`;
        const cls = `nm-${ruleKey}`;
        if (!usedNameRules.has(ruleKey)) {
          usedNameRules.add(ruleKey);
          const lightStart = +(8 + normC * 13).toFixed(2);
          const lightEnd = +(lightStart + 2.5).toFixed(2);
          const sweepStart = +(25 + normC * 12).toFixed(2);
          const sweepMid = +(sweepStart + 3).toFixed(2);
          const sweepEnd = +(sweepStart + 6.5).toFixed(2);
          nameKeyframes.push(`@keyframes ${cls}-kf {
  0%, 2% { opacity: 0; transform: scale(0.3); fill: ${randFill}; }
  6%, ${lightStart}% { opacity: 1; transform: scale(1); fill: ${randFill}; }
  ${lightEnd}%, ${sweepStart}% { opacity: 1; transform: scale(1); fill: ${palette.accentStrong}; }
  ${sweepMid}% { opacity: 1; transform: scale(1.13); fill: ${sweepColor}; }
  ${sweepEnd}%, 88% { opacity: 1; transform: scale(1); fill: ${palette.accentStrong}; }
  95%, 100% { opacity: 0; transform: scale(0.3); fill: ${palette.accentStrong}; }
}
.${cls} { transform-box: fill-box; transform-origin: center; animation: ${cls}-kf ${durationSec}s ease-in-out infinite; }`);
        }
        gRects.push(
          `<rect class="${cls}" x="${rx}" y="${ry}" width="${gCell}" height="${gCell}" rx="3.2" fill="${palette.accentStrong}"/>`,
        );
      }
    }
  }

  // Role & location underneath
  const handleText = `@${config.username}`;
  const handleW = handleText.length * 10 + 22;
  const roleMaxChars = Math.max(24, Math.floor((808 - handleW - 14) / 11));
  const roleLines = wrapLines(config.role, roleMaxChars, 2);
  const roleY = 294;
  const locY = roleLines.length > 1 ? 356 : 338;

  const roleSvg = roleLines
    .map((line, idx) => {
      const lx = idx === 0 ? gX0 + handleW + 14 : gX0;
      const ly = roleY + idx * 24;
      return `<text x="${lx}" y="${ly}" font-size="18" font-weight="400" fill="${palette.text}">${esc(line)}</text>`;
    })
    .join('\n    ');

  const css = [
    buildPopKeyframes({
      prefix: 'pt',
      buckets: 24,
      durationSec,
      buildStartPct: 1,
      buildSpanPct: 22,
      stepWidthPct: 4,
    }),
    buildPopKeyframes({
      prefix: 'bg',
      buckets: 8,
      durationSec,
      buildStartPct: 0.5,
      buildSpanPct: 6,
      stepWidthPct: 3.5,
      overshootScale: 1.04,
    }),
    nameKeyframes.join('\n'),
    buildFadeKeyframes({
      className: 'hd-meta',
      durationSec,
      appearStartPct: 6,
      appearEndPct: 14,
    }),
  ].join('\n');

  const body = `
  <g>
    ${pRects.join('\n    ')}
  </g>
  <g>
    ${gRects.join('\n    ')}
  </g>
  <g class="hd-meta">
    <rect x="${gX0}" y="${roleY - 19}" width="${handleW}" height="26" rx="5" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
    <text x="${gX0 + 11}" y="${roleY - 1}" font-size="15" font-weight="700" fill="${palette.accentStrong}">${esc(handleText)}</text>
    ${roleSvg}
    <g transform="translate(${gX0}, ${locY - 12})">
      <rect x="0" y="0" width="5" height="5" rx="1" fill="${palette.accent}"/>
      <rect x="6" y="0" width="5" height="5" rx="1" fill="${palette.accentStrong}"/>
      <rect x="0" y="6" width="5" height="5" rx="1" fill="${palette.squares[2]}"/>
      <rect x="6" y="6" width="5" height="5" rx="1" fill="${palette.accent}"/>
      <rect x="3" y="12" width="5" height="5" rx="1" fill="${palette.accentStrong}"/>
    </g>
    <text x="${gX0 + 22}" y="${locY + 1}" font-size="16" font-weight="400" fill="${palette.secondary}">${esc(config.location)}</text>
  </g>`;

  const textUsed = [
    handleText,
    ...roleLines,
    config.location,
  ].join('');

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `${config.headerName} — GitHub Profile Header`,
      palette,
      fontFaceCss,
      css,
      body,
    }),
    textUsed,
  };
}

/* -------------------------------------------------------------------------- */
/* 2. About Card (1280 x 304)                                                 */
/* -------------------------------------------------------------------------- */
export function renderAboutCard({ config, data, palette, fontFaceCss }) {
  const W = 1280;
  const H = 304;
  const durationSec = 12;
  const rawCommits =
    config.autoAboutFromPublic && !data?.isSample && data?.aboutCommits?.length
      ? data.aboutCommits
      : config.about;
  const commits = rawCommits.slice(0, 4);
  const startY = 92;
  const rowStep = 52;
  const branchX = 56;
  const branchY1 = startY;
  const branchY2 = startY + (commits.length - 1) * rowStep;
  const lineLen = Math.max(10, branchY2 - branchY1);

  const rows = commits.map((item, i) => {
    const cleanMsg = cleanLabelText(item.message) || 'chore: update public repository';
    const cleanDate = cleanLabelText(item.date) || 'recent';
    const hash = crypto
      .createHash('sha1')
      .update(`${cleanMsg}|${cleanDate}`)
      .digest('hex')
      .slice(0, 7);
    const cy = startY + i * rowStep;
    const isHead = i === 0;
    const nodeFill = isHead ? palette.accentStrong : palette.squares[3 - Math.min(2, i - 1)];
    const msgX = isHead ? 314 : 172;
    const maxMsgChars = Math.floor((1110 - msgX) / 9.4);
    const msg =
      cleanMsg.length > maxMsgChars
        ? `${cleanMsg.slice(0, maxMsgChars - 3)}...`
        : cleanMsg;

    return {
      index: i,
      cy,
      hash,
      isHead,
      nodeFill,
      msgX,
      msg,
      date: cleanDate,
    };
  });

  const rowsSvg = rows
    .map((r) => {
      const cls = `cm-${r.index * 5}`;
      const headBadge = r.isHead
        ? `<rect x="166" y="${r.cy - 13}" width="134" height="24" rx="5" fill="${palette.empty}" stroke="${palette.accent}" stroke-width="1"/>
      <text x="176" y="${r.cy + 3}" font-size="13" font-weight="700" fill="${palette.accentStrong}">(HEAD -&gt; main)</text>`
        : '';
      const headRing = r.isHead
        ? `<rect x="${branchX - 10}" y="${r.cy - 10}" width="20" height="20" rx="5" fill="none" stroke="${palette.accent}" stroke-width="1.2" opacity="0.55"/>`
        : '';

      return `<g class="${cls}">
      ${headRing}
      <rect x="${branchX - 7}" y="${r.cy - 7}" width="14" height="14" rx="3.5" fill="${r.nodeFill}" stroke="${palette.card}" stroke-width="2"/>
      <text x="86" y="${r.cy + 5}" font-size="15" font-weight="700" fill="${palette.accentStrong}">${esc(r.hash)}</text>
      ${headBadge}
      <text x="${r.msgX}" y="${r.cy + 5}" font-size="15.5" font-weight="400" fill="${palette.text}">${esc(r.msg)}</text>
      <text x="1236" y="${r.cy + 5}" text-anchor="end" font-size="13.5" font-weight="400" fill="${palette.secondary}">${esc(r.date)}</text>
    </g>`;
    })
    .join('\n  ');

  const branchCss = `@keyframes branch-draw {
  0%, 3% { stroke-dashoffset: ${lineLen}; opacity: 0; }
  6% { stroke-dashoffset: ${lineLen}; opacity: 1; }
  26%, 88% { stroke-dashoffset: 0; opacity: 1; }
  95%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
}
.branch-line { stroke-dasharray: ${lineLen}; stroke-dashoffset: 0; animation: branch-draw ${durationSec}s ease-out infinite; }`;

  const css = [
    branchCss,
    buildPopKeyframes({
      prefix: 'cm',
      buckets: 20,
      durationSec,
      buildStartPct: 4,
      buildSpanPct: 20,
      stepWidthPct: 5,
      fromScale: 0.92,
      overshootScale: 1.01,
      fromTranslateY: -6,
    }),
  ].join('\n');

  const body = `
  ${renderCardTitle(34, 40, 'git log --graph --oneline', palette)}
  <rect x="1166" y="22" width="76" height="22" rx="5" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
  <text x="1204" y="37" text-anchor="middle" font-size="11.5" font-weight="700" fill="${palette.secondary}">main</text>
  <line class="branch-line" x1="${branchX}" y1="${branchY1}" x2="${branchX}" y2="${branchY2}" stroke="${palette.accent}" stroke-width="2.5" stroke-linecap="round"/>
  ${rowsSvg}`;

  const textUsed = [
    'GIT LOG --GRAPH --ONELINE',
    'main',
    '(HEAD -> main)',
    ...rows.map((r) => r.hash + r.msg + r.date),
  ].join('');

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `About ${config.username} — Git Log`,
      palette,
      fontFaceCss,
      css,
      body,
    }),
    textUsed,
  };
}

/* -------------------------------------------------------------------------- */
/* 3. Stack Card (1280 x 388)                                                 */
/* -------------------------------------------------------------------------- */
export function renderStackCard({ config, palette, fontFaceCss }) {
  const W = 1280;
  const H = 388;
  const durationSec = 12;
  const tools = config.stack.slice(0, 16);
  const cols = 8;
  const tile = 132;
  const gap = 18;
  const startX = (W - (cols * tile + (cols - 1) * gap)) / 2;
  const startY = 72;

  const flipCss = [];
  const tilesSvg = tools.map((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const tx = +(startX + col * (tile + gap)).toFixed(1);
    const ty = +(startY + row * (tile + gap)).toFixed(1);
    const start = +(2 + (i / Math.max(1, tools.length - 1)) * 22).toFixed(2);
    const mid = +(start + 3.2).toFixed(2);
    const end = +(start + 5.5).toFixed(2);

    flipCss.push(`@keyframes fl-${i}-kf {
  0%, ${start}% { opacity: 0; transform: scaleX(0.04) scaleY(0.9); }
  ${mid}% { opacity: 1; transform: scaleX(1.06) scaleY(1.02); }
  ${end}%, 88% { opacity: 1; transform: scaleX(1) scaleY(1); }
  95%, 100% { opacity: 0; transform: scaleX(0.04) scaleY(0.9); }
}
.fl-${i} { transform-box: fill-box; transform-origin: center; animation: fl-${i}-kf ${durationSec}s cubic-bezier(0.22, 1, 0.36, 1) infinite; }`);

    const label = tool.name.length > 13 ? `${tool.name.slice(0, 11)}..` : tool.name;
    return `<g class="fl-${i}">
      <rect x="${tx}" y="${ty}" width="${tile}" height="${tile}" rx="12" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1.2"/>
      <rect x="${tx + tile - 16}" y="${ty + 10}" width="6" height="6" rx="1.5" fill="${palette.squares[2]}"/>
      ${renderIconGroup({
        slug: tool.icon || tool.name,
        x: tx + (tile - 42) / 2,
        y: ty + 24,
        size: 42,
        color: palette.accentStrong,
      })}
      <text x="${tx + tile / 2}" y="${ty + 104}" text-anchor="middle" font-size="13" font-weight="700" fill="${palette.text}">${esc(label)}</text>
    </g>`;
  });

  const countLabel = `${tools.length} tools`;
  const body = `
  ${renderCardTitle(34, 40, 'Tech Stack', palette)}
  <text x="1242" y="40" text-anchor="end" font-size="12" font-weight="400" fill="${palette.secondary}">${esc(countLabel)}</text>
  ${tilesSvg.join('\n  ')}`;

  const textUsed = ['TECH STACK', countLabel, ...tools.map((t) => t.name)].join('');

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `${config.username} — Tech Stack`,
      palette,
      fontFaceCss,
      css: flipCss.join('\n'),
      body,
    }),
    textUsed,
  };
}

/* -------------------------------------------------------------------------- */
/* 4. Stats Card (630 x 370)                                                  */
/* -------------------------------------------------------------------------- */
export function renderStatsCard({ data, palette, fontFaceCss }) {
  const W = 630;
  const H = 370;
  const durationSec = 12;
  const s = data.stats;

  const metrics = [
    { label: 'Commits', value: s.commits ?? 0 },
    { label: 'PRs', value: s.pullRequests ?? 0 },
    { label: 'Issues', value: s.issues ?? 0 },
    { label: 'Stars', value: s.stars ?? 0 },
    { label: 'Repos', value: s.repos ?? 0 },
  ];

  const maxBlocks = 10;
  const scaleMax = Math.max(500, ...metrics.map((m) => m.value));
  const blockSize = 18;
  const blockGap = 4;
  const pitch = blockSize + blockGap;
  const bottomY = 286;
  const centers = [87, 201, 315, 429, 543];

  const blocksSvg = [];
  const textsUsed = ['GITHUB STATS', 'Sample data'];

  metrics.forEach((m, colIdx) => {
    const cx = centers[colIdx];
    const bx = cx - blockSize / 2;
    const count =
      m.value <= 0
        ? 0
        : Math.max(
            1,
            Math.min(
              maxBlocks,
              Math.round((Math.log10(m.value + 1) / Math.log10(scaleMax + 1)) * maxBlocks),
            ),
          );

    // Faint square column background guide (10 empty slots)
    for (let slot = 0; slot < maxBlocks; slot += 1) {
      const sy = bottomY - slot * pitch;
      blocksSvg.push(
        `<rect x="${bx}" y="${sy}" width="${blockSize}" height="${blockSize}" rx="4" fill="${palette.empty}" stroke="${palette.border}" stroke-width="0.8" opacity="0.65"/>`,
      );
    }

    // Active filled tower blocks dropping in bottom-to-top
    for (let b = 0; b < count; b += 1) {
      const sy = bottomY - b * pitch;
      const lvl = 1 + Math.min(3, Math.floor((b / Math.max(1, maxBlocks - 1)) * 3.99));
      const fill = palette.squares[lvl];
      const bucket = Math.min(23, colIdx * 3 + Math.round((b / Math.max(1, maxBlocks - 1)) * 11));
      blocksSvg.push(
        `<rect class="dr-${bucket}" x="${bx}" y="${sy}" width="${blockSize}" height="${blockSize}" rx="4" fill="${fill}"/>`,
      );
    }

    const valText = formatNumber(m.value);
    const topY = count > 0 ? bottomY - (count - 1) * pitch - 11 : bottomY - 10;
    const numBucket = Math.min(23, colIdx * 3 + Math.max(1, count));
    const pillW = Math.max(30, valText.length * 10 + 10);
    blocksSvg.push(
      `<g class="dr-${numBucket}">
        <rect x="${cx - pillW / 2}" y="${topY - 14}" width="${pillW}" height="18" rx="4" fill="${palette.card}"/>
        <text x="${cx}" y="${topY}" text-anchor="middle" font-size="14.5" font-weight="700" fill="${palette.text}">${esc(valText)}</text>
      </g>`,
    );
    blocksSvg.push(
      `<text x="${cx}" y="334" text-anchor="middle" font-size="13" font-weight="700" fill="${palette.secondary}">${esc(m.label)}</text>`,
    );
    textsUsed.push(valText, m.label);
  });

  const css = buildPopKeyframes({
    prefix: 'dr',
    buckets: 24,
    durationSec,
    buildStartPct: 2,
    buildSpanPct: 24,
    stepWidthPct: 4.5,
    fromScale: 0.88,
    overshootScale: 1.04,
    fromTranslateY: -26,
  });

  const body = `
  ${renderCardTitle(30, 38, 'GitHub Stats', palette)}
  ${data.isSample ? renderSampleBadge(palette, W, 22) : ''}
  ${blocksSvg.join('\n  ')}`;

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `${data.username} — GitHub Stats`,
      palette,
      fontFaceCss,
      css,
      body,
    }),
    textUsed: textsUsed.join(''),
  };
}

/* -------------------------------------------------------------------------- */
/* 5. Languages Card (630 x 370)                                              */
/* -------------------------------------------------------------------------- */
function allocate100Squares(languages) {
  const valid = languages.filter((l) => l.size > 0);
  const total = valid.reduce((sum, l) => sum + l.size, 0);
  if (total <= 0) return [];

  const top = valid.slice(0, 5);
  const restSize = valid.slice(5).reduce((sum, l) => sum + l.size, 0);
  if (restSize > 0) {
    top.push({ name: 'Other', size: restSize });
  }

  const exact = top.map((l) => ({
    name: l.name,
    pct: (l.size / total) * 100,
    floor: Math.floor((l.size / total) * 100),
    rem: ((l.size / total) * 100) % 1,
  }));

  let assigned = exact.reduce((sum, e) => sum + e.floor, 0);
  const byRem = [...exact].sort((a, b) => b.rem - a.rem);
  let i = 0;
  while (assigned < 100 && i < byRem.length) {
    byRem[i].floor += 1;
    assigned += 1;
    i += 1;
  }

  return exact.map((e, idx) => ({
    name: e.name,
    squares: e.floor,
    pctText: `${e.pct.toFixed(1)}%`,
    colorIndex: idx,
  }));
}

export function renderLanguagesCard({ data, palette, fontFaceCss }) {
  const W = 630;
  const H = 370;
  const durationSec = 12;

  const slices = allocate100Squares(data.languages || []);
  const cellColors = [];
  slices.forEach((sl) => {
    const color = palette.languageSwatches[sl.colorIndex % palette.languageSwatches.length];
    for (let k = 0; k < sl.squares; k += 1) {
      cellColors.push(color);
    }
  });
  while (cellColors.length < 100) {
    cellColors.push(palette.empty);
  }

  const gx0 = 32;
  const gy0 = 78;
  const cell = 22;
  const pitch = 25;
  const gridSvg = [];

  for (let idx = 0; idx < 100; idx += 1) {
    const row = Math.floor(idx / 10);
    const col = idx % 10;
    const rx = gx0 + col * pitch;
    const ry = gy0 + row * pitch;
    const bucket = Math.min(24, Math.floor((idx / 99) * 24.99));
    gridSvg.push(
      `<rect class="lg-${bucket}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="4.5" fill="${cellColors[idx]}"/>`,
    );
  }

  const textsUsed = ['LANGUAGES', 'Sample data'];
  const legendSvg = slices.map((sl, i) => {
    const ly = 96 + i * 40;
    const color = palette.languageSwatches[sl.colorIndex % palette.languageSwatches.length];
    const bucket = Math.min(24, 3 + i * 4);
    const nameLabel = sl.name.length > 14 ? `${sl.name.slice(0, 12)}..` : sl.name;
    textsUsed.push(nameLabel, sl.pctText);
    return `<g class="lg-${bucket}">
      <rect x="314" y="${ly - 12}" width="14" height="14" rx="3.5" fill="${color}"/>
      <text x="338" y="${ly}" font-size="14" font-weight="700" fill="${palette.text}">${esc(nameLabel)}</text>
      <text x="596" y="${ly}" text-anchor="end" font-size="13.5" font-weight="400" fill="${palette.secondary}">${esc(sl.pctText)}</text>
      <line x1="314" y1="${ly + 14}" x2="596" y2="${ly + 14}" stroke="${palette.border}" stroke-width="1" opacity="0.5"/>
    </g>`;
  });

  const css = buildPopKeyframes({
    prefix: 'lg',
    buckets: 25,
    durationSec,
    buildStartPct: 2,
    buildSpanPct: 26,
    stepWidthPct: 4,
    fromScale: 0.3,
    overshootScale: 1.07,
  });

  const body = `
  ${renderCardTitle(30, 38, 'Languages', palette)}
  ${data.isSample ? renderSampleBadge(palette, W, 22) : ''}
  ${gridSvg.join('\n  ')}
  ${legendSvg.join('\n  ')}`;

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `${data.username} — Top Languages`,
      palette,
      fontFaceCss,
      css,
      body,
    }),
    textUsed: textsUsed.join(''),
  };
}

/* -------------------------------------------------------------------------- */
/* 6. Streak Card (1280 x 310)                                                */
/* -------------------------------------------------------------------------- */
const LEVEL_TO_IDX = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

export function renderStreakCard({ data, palette, fontFaceCss }) {
  const W = 1280;
  const H = 310;
  const durationSec = 13;

  const weeks = (data.calendar?.weeks || []).slice(-53);
  const cell = 11.5;
  const pitch = 14.5;
  const gx0 = 72;
  const gy0 = 96;

  const longest = data.streak?.longestStreak || { count: 0, start: null, end: null };
  const current = data.streak?.currentStreak || { count: 0, start: null, end: null };
  const totalContrib = data.streak?.totalContributions ?? data.calendar?.totalContributions ?? 0;

  const allDays = weeks.flatMap((w) => w.days);
  const firstDate = allDays[0]?.date || '';
  const lastDate = allDays[allDays.length - 1]?.date || '';

  // Collect ordered longest-streak dates for 1-day-at-a-time lighting.
  const streakDays = [];
  if (longest.start && longest.end) {
    for (const d of allDays) {
      if (d.date >= longest.start && d.date <= longest.end) {
        streakDays.push(d.date);
      }
    }
  }
  const streakIndexByDate = new Map(streakDays.map((d, i) => [d, i]));

  const monthLabels = [];
  let prevMonth = '';
  let lastMonthX = -100;
  const rectsSvg = [];
  const streakCss = [];
  const textsUsed = ['CONTRIBUTION STREAK', 'Sample data', 'Mon', 'Wed', 'Fri'];

  weeks.forEach((week, wIdx) => {
    const firstDay = week.days[0];
    if (firstDay) {
      const m = formatMonthShort(firstDay.date);
      const mx = +(gx0 + wIdx * pitch).toFixed(1);
      // Skip week 0 if the very next week flips into a new month right next to it.
      const nextMonth = weeks[wIdx + 1]?.days?.[0] ? formatMonthShort(weeks[wIdx + 1].days[0].date) : m;
      if (m !== prevMonth && wIdx < weeks.length - 1 && !(wIdx === 0 && nextMonth !== m) && mx - lastMonthX >= 36) {
        prevMonth = m;
        lastMonthX = mx;
        monthLabels.push(
          `<text x="${mx}" y="${gy0 - 12}" font-size="11" font-weight="400" fill="${palette.secondary}">${esc(m)}</text>`,
        );
        textsUsed.push(m);
      } else if (m !== prevMonth) {
        prevMonth = m;
      }
    }

    week.days.forEach((day, dIdx) => {
      const rx = +(gx0 + wIdx * pitch).toFixed(1);
      const ry = +(gy0 + dIdx * pitch).toFixed(1);
      const baseLvl = LEVEL_TO_IDX[day.level] ?? (day.count > 0 ? 2 : 0);
      const baseColor = palette.squares[baseLvl];
      const sIdx = streakIndexByDate.get(day.date);

      if (sIdx === undefined) {
        const b = Math.min(23, Math.floor((wIdx / Math.max(1, weeks.length - 1)) * 23.99));
        rectsSvg.push(
          `<rect class="cal-${b}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2.5" fill="${baseColor}"/>`,
        );
      } else {
        const totalStreak = Math.max(1, streakDays.length - 1);
        const popStart = +(1 + (wIdx / Math.max(1, weeks.length - 1)) * 13).toFixed(2);
        const popEnd = +(popStart + 2.5).toFixed(2);
        const litStart = +(19 + (sIdx / totalStreak) * 18).toFixed(2);
        const litPeak = +(litStart + 1.5).toFixed(2);
        const litDone = +(litStart + 3.2).toFixed(2);
        const cls = `st-${sIdx}`;

        streakCss.push(`@keyframes ${cls}-kf {
  0%, ${popStart}% { opacity: 0; transform: scale(0.25); fill: ${baseColor}; stroke-width: 0; }
  ${popEnd}%, ${litStart}% { opacity: 1; transform: scale(1); fill: ${baseColor}; stroke-width: 0; }
  ${litPeak}% { opacity: 1; transform: scale(1.24); fill: ${palette.accentStrong}; stroke-width: 1.3; }
  ${litDone}%, 89% { opacity: 1; transform: scale(1); fill: ${palette.accentStrong}; stroke-width: 1.1; }
  96%, 100% { opacity: 0; transform: scale(0.25); fill: ${palette.accentStrong}; stroke-width: 0; }
}
.${cls} { transform-box: fill-box; transform-origin: center; animation: ${cls}-kf ${durationSec}s ease-out infinite; }`);

        rectsSvg.push(
          `<rect class="${cls}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2.5" fill="${palette.accentStrong}" stroke="${palette.text}" stroke-width="1.1"/>`,
        );
      }
    });
  });

  // Right-side streak metrics panel
  const totalRange =
    firstDate && lastDate ? `${formatDateLabel(firstDate)} - ${formatDateLabel(lastDate)}` : 'Past 12 months';
  const curRange =
    current.count > 0 && current.start
      ? `${formatDateLabel(current.start)} - ${formatDateLabel(current.end)}`
      : 'No active streak';
  const longRange =
    longest.count > 0 && longest.start
      ? `${formatDateLabel(longest.start)} - ${formatDateLabel(longest.end)}`
      : 'No contributions';

  const panels = [
    {
      title: 'Total Contributions',
      value: formatNumber(totalContrib),
      sub: totalRange,
      highlight: false,
      cls: 'sm-0',
    },
    {
      title: 'Current Streak',
      value: `${current.count} ${current.count === 1 ? 'day' : 'days'}`,
      sub: curRange,
      highlight: false,
      cls: 'sm-1',
    },
    {
      title: 'Longest Streak',
      value: `${longest.count} ${longest.count === 1 ? 'day' : 'days'}`,
      sub: longRange,
      highlight: true,
      cls: 'sm-2',
    },
  ];

  const panelX = 874;
  const panelW = 372;
  const panelsSvg = panels.map((p, idx) => {
    const py = 74 + idx * 72;
    textsUsed.push(p.title, p.value, p.sub);
    return `<g class="${p.cls}">
      <rect x="${panelX}" y="${py}" width="${panelW}" height="62" rx="10" fill="${palette.empty}" stroke="${p.highlight ? palette.accent : palette.border}" stroke-width="${p.highlight ? 1.5 : 1.1}"/>
      <text x="${panelX + 16}" y="${py + 23}" font-size="11.5" font-weight="700" fill="${palette.secondary}">${esc(p.title)}</text>
      <text x="${panelX + 16}" y="${py + 46}" font-size="11" font-weight="400" fill="${palette.secondary}">${esc(p.sub)}</text>
      <text x="${panelX + panelW - 16}" y="${py + 39}" text-anchor="end" font-size="20" font-weight="700" fill="${p.highlight ? palette.accentStrong : palette.text}">${esc(p.value)}</text>
    </g>`;
  });

  const css = [
    buildPopKeyframes({
      prefix: 'cal',
      buckets: 24,
      durationSec,
      buildStartPct: 1,
      buildSpanPct: 14,
      stepWidthPct: 3.5,
      clearStartPct: 89,
      clearEndPct: 96,
      overshootScale: 1.05,
    }),
    streakCss.join('\n'),
    buildFadeKeyframes({
      className: 'sm-0',
      durationSec,
      appearStartPct: 4,
      appearEndPct: 12,
      clearStartPct: 89,
      clearEndPct: 96,
    }),
    buildFadeKeyframes({
      className: 'sm-1',
      durationSec,
      appearStartPct: 10,
      appearEndPct: 18,
      clearStartPct: 89,
      clearEndPct: 96,
    }),
    buildFadeKeyframes({
      className: 'sm-2',
      durationSec,
      appearStartPct: 20,
      appearEndPct: 28,
      clearStartPct: 89,
      clearEndPct: 96,
    }),
  ].join('\n');

  const body = `
  ${renderCardTitle(34, 38, 'Contribution Streak', palette)}
  ${data.isSample ? renderSampleBadge(palette, W, 20) : ''}
  ${monthLabels.join('\n  ')}
  <text x="34" y="${gy0 + 1 * pitch + 9}" font-size="10.5" fill="${palette.secondary}">Mon</text>
  <text x="34" y="${gy0 + 3 * pitch + 9}" font-size="10.5" fill="${palette.secondary}">Wed</text>
  <text x="34" y="${gy0 + 5 * pitch + 9}" font-size="10.5" fill="${palette.secondary}">Fri</text>
  ${rectsSvg.join('\n  ')}
  ${panelsSvg.join('\n  ')}`;

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `${data.username} — Contribution Streak`,
      palette,
      fontFaceCss,
      css,
      body,
    }),
    textUsed: textsUsed.join(''),
  };
}

/* -------------------------------------------------------------------------- */
/* 7. Section Headings (1280 x 76) & Repo Cards (630 x 210)                   */
/* -------------------------------------------------------------------------- */
function formatMonthYear(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function renderSectionHeadingCard({
  config,
  palette,
  fontFaceCss,
  title,
  subtitle,
  subtitleX,
  squareCount = 4,
  isSample = false,
}) {
  const W = 1280;
  const H = 76;
  const durationSec = 12;

  const rightOffset = isSample ? 114 : 0;
  const sqBaseX = W - 36 - rightOffset - (squareCount * 24 - 8);
  const squares = Array.from({ length: squareCount }, (_, i) => {
    const sx = sqBaseX + i * 24;
    const shadeIdx = Math.min(4, Math.max(1, 5 - squareCount + i));
    return `<rect class="ph-${i}" x="${sx}" y="30" width="16" height="16" rx="3.5" fill="${palette.squares[shadeIdx]}"/>`;
  });

  const css = [
    buildPopKeyframes({
      prefix: 'ph',
      buckets: Math.max(2, squareCount),
      durationSec,
      buildStartPct: 4,
      buildSpanPct: 12,
      stepWidthPct: 4,
    }),
    buildFadeKeyframes({
      className: 'ph-title',
      durationSec,
      appearStartPct: 2,
      appearEndPct: 10,
      fromTranslateY: 4,
    }),
  ].join('\n');

  const body = `
  <g class="ph-title">
    ${renderCardTitle(34, 43, title, palette)}
    <text x="${subtitleX}" y="43" font-size="13" font-weight="400" fill="${palette.secondary}">${esc(subtitle)}</text>
  </g>
  ${squares.join('\n  ')}
  ${isSample ? renderSampleBadge(palette, W, 27) : ''}`;

  const textUsed = `${title.toUpperCase()}${subtitle}${isSample ? 'Sample data' : ''}`;

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `${config.username} — ${title}`,
      palette,
      fontFaceCss,
      css,
      body,
    }),
    textUsed,
  };
}

function renderRepoCard({ project, index, palette, fontFaceCss, isSample = false, showUpdated = false }) {
  const W = 630;
  const H = 210;
  const durationSec = 12;

  const cleanName = cleanLabelText(project.name) || 'repository';
  const maxNameLen = isSample ? 22 : 34;
  const displayName =
    cleanName.length > maxNameLen ? `${cleanName.slice(0, maxNameLen - 3)}...` : cleanName;

  const cleanDesc = cleanLabelText(project.description) || 'Public repository on GitHub.';
  const descLines = wrapLines(cleanDesc, 52, 2);

  const rawTags = (project.tags || []).map((t) => cleanLabelText(t)).filter(Boolean);
  if (showUpdated) {
    const updatedTag = formatMonthYear(project.pushedAt || project.createdAt);
    if (updatedTag && rawTags.length < 3) {
      rawTags.push(updatedTag);
    }
    if (rawTags.length === 0) {
      rawTags.push('Public');
    }
  }
  const tags = rawTags.slice(0, 3);

  // Build right-aligned tag pills on bottom row
  const tagNodes = [];
  let rightCursor = 598;
  for (let i = tags.length - 1; i >= 0; i -= 1) {
    const label = tags[i].length > 16 ? `${tags[i].slice(0, 14)}..` : tags[i];
    const pw = Math.max(48, label.length * 7.8 + 20);
    const px = +(rightCursor - pw).toFixed(1);
    tagNodes.unshift({ label, px, pw, idx: i });
    rightCursor = px - 8;
  }

  const tagsSvg = tagNodes
    .map(
      (t) => `<g class="pj-${4 + t.idx}">
      <rect x="${t.px}" y="156" width="${t.pw}" height="24" rx="5" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
      <text x="${t.px + t.pw / 2}" y="172" text-anchor="middle" font-size="11.5" font-weight="700" fill="${palette.secondary}">${esc(t.label)}</text>
    </g>`,
    )
    .join('\n  ');

  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text class="pj-2" x="30" y="${96 + idx * 24}" font-size="14" font-weight="400" fill="${palette.secondary}">${esc(line)}</text>`,
    )
    .join('\n  ');

  const langText = cleanLabelText(project.language) || 'Code';
  const dotColor = languageDotColor(langText, palette);
  const css = [
    buildPopKeyframes({
      prefix: 'pj',
      buckets: 8,
      durationSec,
      buildStartPct: 2 + index * 2,
      buildSpanPct: 16,
      stepWidthPct: 4.5,
      fromScale: 0.9,
      overshootScale: 1.02,
      fromTranslateY: 6,
    }),
  ].join('\n');

  const sampleBadge = isSample
    ? `<g class="pj-1">
    <rect x="458" y="26" width="104" height="22" rx="5" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
    <rect x="466" y="33" width="7" height="7" rx="1.5" fill="${palette.accent}"/>
    <text x="479" y="41" font-size="10.5" font-weight="600" fill="${palette.secondary}">Sample data</text>
  </g>`
    : '';

  const body = `
  <g class="pj-0">
    <rect x="30" y="30" width="16" height="16" rx="3.5" fill="${palette.accentStrong}"/>
    <rect x="35" y="35" width="6" height="6" rx="1" fill="${palette.card}"/>
    <text x="58" y="44" font-size="19" font-weight="700" fill="${palette.text}">${esc(displayName)}</text>
  </g>
  ${sampleBadge}
  <g class="pj-1">
    <rect x="572" y="24" width="26" height="26" rx="6" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
    <path d="M580 42L590 32M582 32h8v8" fill="none" stroke="${palette.accentStrong}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  ${descSvg}
  <g class="pj-3">
    <rect x="30" y="162" width="12" height="12" rx="3" fill="${dotColor}"/>
    <text x="50" y="172" font-size="13" font-weight="700" fill="${palette.text}">${esc(langText)}</text>
  </g>
  ${tagsSvg}`;

  const textUsed = [
    displayName,
    ...descLines,
    langText,
    ...tagNodes.map((t) => t.label),
    isSample ? 'Sample data' : '',
  ].join('');

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `${displayName} — ${langText}`,
      palette,
      fontFaceCss,
      css,
      body,
    }),
    textUsed,
  };
}

export function renderLatestHeadingCard({ config, data, palette, fontFaceCss }) {
  return renderSectionHeadingCard({
    config,
    palette,
    fontFaceCss,
    title: 'Latest Public Projects',
    subtitle: '// auto-updated from newest GitHub repositories',
    subtitleX: 300,
    squareCount: 2,
    isSample: Boolean(data.isSample),
  });
}

export function renderWriteupsHeadingCard({ config, publications, palette, fontFaceCss }) {
  return renderSectionHeadingCard({
    config,
    palette,
    fontFaceCss,
    title: 'Latest Writeups',
    subtitle: '// 4nuxd.one/writeups',
    subtitleX: 232,
    squareCount: 2,
    isSample: Boolean(publications?.isSample),
  });
}

export function renderThreatIntelHeadingCard({ config, publications, palette, fontFaceCss }) {
  return renderSectionHeadingCard({
    config,
    palette,
    fontFaceCss,
    title: 'Threat Intel - Threxar',
    subtitle: '// threxar.4nuxd.one - feed, dark web & research',
    subtitleX: 286,
    squareCount: 3,
    isSample: Boolean(publications?.isSample),
  });
}

export function renderPublicationCard({ item, index, isSample, palette, fontFaceCss }) {
  const W = 630;
  const H = 210;
  const durationSec = 12;

  const cleanTitle = cleanLabelText(item.title) || 'Security Publication';
  const titleLines = wrapLines(cleanTitle, 50, 2);

  const cleanDesc = cleanLabelText(item.description) || 'Published security report and analysis.';
  const descLines = wrapLines(cleanDesc, 68, 2);

  const kindText = cleanLabelText(item.kind || 'POST').toUpperCase();
  const kindW = Math.max(54, kindText.length * 7.6 + 18);
  const dateText = formatMonthYear(item.pubDate) || 'Latest';
  const categoryText = cleanLabelText(item.category || 'Security');
  const catLabel =
    categoryText.length > 26 ? `${categoryText.slice(0, 23)}...` : categoryText;
  const sourceText = cleanLabelText(item.source || '4nuxd.one');
  const sourceW = Math.max(76, sourceText.length * 7.6 + 18);
  const sourceX = +(598 - sourceW).toFixed(1);

  const dotColor =
    kindText === 'DARK WEB'
      ? palette.accentStrong
      : kindText === 'RESEARCH'
        ? palette.accent
        : kindText === 'FEED'
          ? palette.squares[3]
          : palette.squares[2];

  const css = buildPopKeyframes({
    prefix: 'pb',
    buckets: 8,
    durationSec,
    buildStartPct: 2 + (index % 2) * 2,
    buildSpanPct: 16,
    stepWidthPct: 4.5,
    fromScale: 0.9,
    overshootScale: 1.02,
    fromTranslateY: 6,
  });

  const sampleBadge = isSample
    ? `<g class="pb-1">
    <rect x="458" y="24" width="104" height="22" rx="5" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
    <rect x="466" y="31" width="7" height="7" rx="1.5" fill="${palette.accent}"/>
    <text x="479" y="39" font-size="10.5" font-weight="600" fill="${palette.secondary}">Sample data</text>
  </g>`
    : '';

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text class="pb-2" x="30" y="${78 + idx * 22}" font-size="16" font-weight="700" fill="${palette.text}">${esc(line)}</text>`,
    )
    .join('\n  ');

  const descY0 = titleLines.length > 1 ? 127 : 114;
  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text class="pb-3" x="30" y="${descY0 + idx * 19}" font-size="12.5" font-weight="400" fill="${palette.secondary}">${esc(line)}</text>`,
    )
    .join('\n  ');

  const body = `
  <g class="pb-0">
    <rect x="30" y="26" width="${kindW}" height="22" rx="5" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
    <rect x="37" y="33.5" width="7" height="7" rx="1.5" fill="${dotColor}"/>
    <text x="49" y="40.5" font-size="10.5" font-weight="700" fill="${palette.text}">${esc(kindText)}</text>
    <text x="${30 + kindW + 12}" y="40.5" font-size="11.5" font-weight="400" fill="${palette.secondary}">${esc(dateText)}</text>
  </g>
  ${sampleBadge}
  <g class="pb-1">
    <rect x="572" y="24" width="26" height="26" rx="6" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
    <path d="M580 42L590 32M582 32h8v8" fill="none" stroke="${palette.accentStrong}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  ${titleSvg}
  ${descSvg}
  <g class="pb-4">
    <rect x="30" y="167" width="11" height="11" rx="3" fill="${dotColor}"/>
    <text x="48" y="176.5" font-size="12.5" font-weight="700" fill="${palette.text}">${esc(catLabel)}</text>
  </g>
  <g class="pb-5">
    <rect x="${sourceX}" y="161" width="${sourceW}" height="22" rx="5" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1"/>
    <text x="${sourceX + sourceW / 2}" y="175.5" text-anchor="middle" font-size="11" font-weight="700" fill="${palette.secondary}">${esc(sourceText)}</text>
  </g>`;

  const textUsed = [
    kindText,
    dateText,
    ...titleLines,
    ...descLines,
    catLabel,
    sourceText,
    isSample ? 'Sample data' : '',
  ].join('');

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `${kindText}: ${cleanTitle}`,
      palette,
      fontFaceCss,
      css,
      body,
    }),
    textUsed,
  };
}

export function renderLatestProjectCard({ project, index, isSample, palette, fontFaceCss }) {
  return renderRepoCard({
    project,
    index,
    palette,
    fontFaceCss,
    isSample: Boolean(isSample),
    showUpdated: true,
  });
}

export function renderProjectsHeadingCard({ config, palette, fontFaceCss }) {
  return renderSectionHeadingCard({
    config,
    palette,
    fontFaceCss,
    title: 'Featured Projects',
    subtitle: '// pinned public GitHub repositories',
    subtitleX: 248,
    squareCount: 4,
    isSample: false,
  });
}

export function renderProjectCard({ project, index, palette, fontFaceCss }) {
  return renderRepoCard({
    project,
    index,
    palette,
    fontFaceCss,
    isSample: false,
    showUpdated: false,
  });
}

/* -------------------------------------------------------------------------- */
/* 8. Link Button Card (300 x 96)                                             */
/* -------------------------------------------------------------------------- */
export function renderLinkCard({ link, index, palette, fontFaceCss }) {
  const W = 300;
  const H = 96;
  const durationSec = 11;

  const label = link.label.length > 18 ? `${link.label.slice(0, 16)}..` : link.label;
  const dots = [
    [264, 16, palette.squares[1], 1],
    [274, 16, palette.squares[2], 2],
    [264, 26, palette.squares[3], 3],
    [274, 26, palette.squares[4], 4],
  ]
    .map(
      ([dx, dy, fill, b]) =>
        `<rect class="lk-${b}" x="${dx}" y="${dy}" width="7" height="7" rx="1.8" fill="${fill}"/>`,
    )
    .join('\n  ');

  const css = buildPopKeyframes({
    prefix: 'lk',
    buckets: 6,
    durationSec,
    buildStartPct: 2 + index * 2,
    buildSpanPct: 14,
    stepWidthPct: 4.5,
    fromScale: 0.75,
    overshootScale: 1.05,
  });

  const body = `
  <g class="lk-0">
    <rect x="18" y="20" width="56" height="56" rx="12" fill="${palette.empty}" stroke="${palette.border}" stroke-width="1.2"/>
    ${renderIconGroup({
      slug: link.icon || link.name,
      x: 32,
      y: 34,
      size: 28,
      color: palette.accentStrong,
    })}
  </g>
  <g class="lk-5">
    <text x="90" y="45" font-size="16" font-weight="700" fill="${palette.text}">${esc(link.name)}</text>
    <text x="90" y="67" font-size="12.5" font-weight="400" fill="${palette.secondary}">${esc(label)}</text>
  </g>
  ${dots}`;

  const textUsed = link.name + label;

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `${link.name} — ${link.label}`,
      palette,
      fontFaceCss,
      css,
      body,
    }),
    textUsed,
  };
}

/* -------------------------------------------------------------------------- */
/* 9. Footer Card (1280 x 116)                                                */
/* -------------------------------------------------------------------------- */
export function renderFooterCard({ config, palette, fontFaceCss }) {
  const W = 1280;
  const H = 116;
  const durationSec = 12;

  const totalSquares = 28;
  const sqSize = 14;
  const sqGap = 6;
  const barX0 = 330;
  const barY = 51;

  const squaresSvg = [];
  for (let i = 0; i < totalSquares; i += 1) {
    const sx = barX0 + i * (sqSize + sqGap);
    const lvl = 1 + Math.min(3, Math.floor((i / (totalSquares - 1)) * 3.99));
    const fill = palette.squares[lvl];
    const bucket = Math.min(27, i);
    squaresSvg.push(
      `<rect class="ft-g" x="${sx}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="3.2" fill="${palette.empty}"/>`,
    );
    squaresSvg.push(
      `<rect class="ft-${bucket}" x="${sx}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="3.2" fill="${fill}"/>`,
    );
  }

  const css = [
    buildPopKeyframes({
      prefix: 'ft',
      buckets: 28,
      durationSec,
      buildStartPct: 4,
      buildSpanPct: 22,
      stepWidthPct: 3.5,
      fromScale: 0.25,
      overshootScale: 1.1,
    }),
    buildFadeKeyframes({
      className: 'ft-cmd',
      durationSec,
      appearStartPct: 1,
      appearEndPct: 6,
      fromTranslateY: 4,
    }),
    buildFadeKeyframes({
      className: 'ft-done',
      durationSec,
      appearStartPct: 27,
      appearEndPct: 32,
      fromTranslateY: 4,
    }),
    buildFadeKeyframes({
      className: 'ft-g',
      durationSec,
      appearStartPct: 1,
      appearEndPct: 5,
      fromTranslateY: 0,
    }),
  ].join('\n');

  const body = `
  <text class="ft-cmd" x="42" y="64" font-size="16" font-weight="700" fill="${palette.text}">$ git push origin main</text>
  ${squaresSvg.join('\n  ')}
  <g class="ft-done">
    <rect x="928" y="48" width="20" height="20" rx="5" fill="${palette.accentStrong}"/>
    <path d="M933.5 58l3.2 3.2 6.3-6.4" fill="none" stroke="${palette.card}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="958" y="64" font-size="15.5" font-weight="700" fill="${palette.secondary}">Everything up-to-date</text>
  </g>`;

  const textUsed = '$ git push origin mainEverything up-to-date';

  return {
    svg: buildCardSvg({
      width: W,
      height: H,
      title: `${config.username} — Git Push Footer`,
      palette,
      fontFaceCss,
      css,
      body,
    }),
    textUsed,
  };
}
