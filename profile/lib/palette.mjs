function parseHex(hex) {
  const clean = hex.replace('#', '').trim();
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function mixHex(hexA, hexB, t) {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export function buildModePalette(config, mode) {
  const base = config.theme[mode];
  const sq = base.squares; // [empty, lvl1, lvl2, lvl3, lvl4]

  // 7 portrait shades from background-adjacent to deepest/brightest feature.
  // Light mode: light -> dark (dark ink features read naturally on light card).
  // Dark mode: dark -> bright (bright highlight features read naturally on dark card).
  const portraitShades =
    mode === 'light'
      ? [
          sq[1],
          mixHex(sq[1], sq[2], 0.5),
          sq[2],
          mixHex(sq[2], sq[3], 0.5),
          sq[3],
          mixHex(sq[3], sq[4], 0.55),
          sq[4],
        ]
      : [
          mixHex(sq[0], sq[1], 0.65),
          sq[1],
          mixHex(sq[1], sq[2], 0.55),
          sq[2],
          sq[3],
          mixHex(sq[3], sq[4], 0.5),
          sq[4],
        ];

  // Language grid colors harmonised with the active theme.
  const languageSwatches =
    mode === 'light'
      ? [sq[3], sq[4], '#D95D39', sq[2], '#8B2635', base.secondary]
      : [sq[4], sq[3], '#FF8A5B', sq[2], '#C84B5A', base.secondary];

  return {
    mode,
    card: base.card,
    border: base.border,
    text: base.text,
    secondary: base.secondary,
    squares: sq,
    empty: sq[0],
    accent: sq[3],
    accentStrong: sq[4],
    portraitShades,
    languageSwatches,
  };
}
