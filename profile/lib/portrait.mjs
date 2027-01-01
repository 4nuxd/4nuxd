import sharp from 'sharp';

function luma(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function colorDist(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Extracts a 40x40 portrait grid from `imagePath`.
 * Returns a 40x40 matrix of values:
 *   0       = plain background (draw as empty square)
 *   1 .. 7  = normalized foreground brightness bucket (1 = darkest pixel, 7 = brightest pixel)
 */
export async function buildPortraitGrid(imagePath, cropCfg = {}) {
  const SIZE = 40;
  const img = sharp(imagePath).rotate();
  const meta = await img.metadata();
  const w = meta.width || 400;
  const h = meta.height || 400;
  const base = Math.min(w, h);

  const cropFrac = typeof cropCfg.size === 'number' ? cropCfg.size : 0.62;
  const cropPx = Math.max(40, Math.round(base * Math.min(1, Math.max(0.2, cropFrac))));
  const leftFrac = typeof cropCfg.left === 'number' ? cropCfg.left : 0.19;
  const topFrac = typeof cropCfg.top === 'number' ? cropCfg.top : 0.02;

  const left = Math.max(0, Math.min(w - cropPx, Math.round(w * leftFrac)));
  const top = Math.max(0, Math.min(h - cropPx, Math.round(h * topFrac)));

  const { data } = await img
    .extract({ left, top, width: cropPx, height: cropPx })
    .resize(SIZE, SIZE, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = new Array(SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const o = i * 4;
    pixels[i] = [data[o], data[o + 1], data[o + 2], data[o + 3]];
  }

  // Collect corner / top-edge samples to model the plain background.
  const cornerSamples = [];
  for (let y = 0; y < 6; y += 1) {
    for (let x = 0; x < 6; x += 1) {
      cornerSamples.push(pixels[y * SIZE + x]);
      cornerSamples.push(pixels[y * SIZE + (SIZE - 1 - x)]);
    }
  }

  // Determine background via flood-fill from top & upper-side perimeter pixels.
  const isBg = new Uint8Array(SIZE * SIZE);
  const queue = [];

  const isSkinTone = (r, g, b) => r > g + 12 && r > b + 18 && r > 75;
  const matchesCornerBg = (px) => {
    let minD = Infinity;
    for (const s of cornerSamples) {
      const d = colorDist(px, s);
      if (d < minD) minD = d;
    }
    return minD < 46;
  };

  for (let x = 0; x < SIZE; x += 1) {
    queue.push(x);
  }
  for (let y = 0; y < Math.floor(SIZE * 0.72); y += 1) {
    queue.push(y * SIZE);
    queue.push(y * SIZE + (SIZE - 1));
  }

  const visited = new Uint8Array(SIZE * SIZE);
  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    if (visited[idx]) continue;
    visited[idx] = 1;

    const x = idx % SIZE;
    const y = Math.floor(idx / SIZE);
    const px = pixels[idx];
    const [r, g, b, a] = px;

    if (a < 80) {
      isBg[idx] = 1;
    } else {
      // Keep central torso/shoulders intact while letting top & upper sides peel away background.
      const nx = (x - (SIZE - 1) / 2) / (SIZE / 2);
      const ny = (y - (SIZE - 1) * 0.56) / (SIZE / 2);
      const inCorePortrait = nx * nx * 1.6 + ny * ny * 0.9 < 0.42;
      if (inCorePortrait || isSkinTone(r, g, b)) continue;

      const nearEdge = x < 8 || x >= SIZE - 8 || y < 8;
      if (!nearEdge && !matchesCornerBg(px)) continue;
      if (!matchesCornerBg(px) && luma(r, g, b) < 0.25 && y > 10) continue;

      isBg[idx] = 1;
    }

    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x < SIZE - 1 ? idx + 1 : -1,
      y > 0 ? idx - SIZE : -1,
      y < SIZE - 1 ? idx + SIZE : -1,
    ];
    for (const nIdx of neighbors) {
      if (nIdx < 0 || visited[nIdx]) continue;
      const npx = pixels[nIdx];
      if (npx[3] < 80 || colorDist(px, npx) < 34 || matchesCornerBg(npx)) {
        queue.push(nIdx);
      }
    }
  }

  // Also clear any isolated transparent pixels.
  const fgLumas = [];
  const rawLuma = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const [r, g, b, a] = pixels[i];
    if (a < 80) isBg[i] = 1;
    const yVal = luma(r, g, b);
    rawLuma[i] = yVal;
    if (!isBg[i]) fgLumas.push(yVal);
  }

  if (fgLumas.length === 0) {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  }

  fgLumas.sort((a, b) => a - b);
  const pLow = fgLumas[Math.floor(fgLumas.length * 0.04)] ?? 0;
  const pHigh = fgLumas[Math.floor(fgLumas.length * 0.96)] ?? 1;
  const span = Math.max(0.08, pHigh - pLow);

  const grid = [];
  for (let y = 0; y < SIZE; y += 1) {
    const row = [];
    for (let x = 0; x < SIZE; x += 1) {
      const idx = y * SIZE + x;
      if (isBg[idx]) {
        row.push(0);
        continue;
      }
      const norm = Math.max(0, Math.min(1, (rawLuma[idx] - pLow) / span));
      // Mild S-curve contrast boost for crisp 7-level facial features.
      const contrasted = norm * norm * (3 - 2 * norm);
      const bucket = Math.max(1, Math.min(7, 1 + Math.floor(contrasted * 6.999)));
      row.push(bucket);
    }
    grid.push(row);
  }

  return grid;
}
