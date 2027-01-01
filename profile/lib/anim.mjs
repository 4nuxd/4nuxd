/**
 * Generates bucketed CSS keyframe animations on a synchronized cycle (10–14s)
 * so every animated square/item starts from its finished resting SVG attribute
 * (preserved for static renders and `prefers-reduced-motion: reduce`), then:
 *   build (0..buildEnd%) -> hold (buildEnd..clearStart%) -> clear (clearStart..clearEnd%) -> pause
 */
export function buildPopKeyframes({
  prefix = 'p',
  buckets = 24,
  durationSec = 12,
  buildStartPct = 2,
  buildSpanPct = 24,
  stepWidthPct = 4,
  clearStartPct = 88,
  clearEndPct = 95,
  fromScale = 0.25,
  overshootScale = 1.08,
  fromTranslateY = 0,
}) {
  const rules = [];
  const keyframes = [];

  for (let i = 0; i < buckets; i += 1) {
    const ratio = buckets > 1 ? i / (buckets - 1) : 0;
    const start = +(buildStartPct + ratio * buildSpanPct).toFixed(2);
    const mid = +(start + stepWidthPct * 0.65).toFixed(2);
    const end = +(start + stepWidthPct).toFixed(2);
    const name = `${prefix}-k-${i}`;

    const fromTransform =
      fromTranslateY !== 0
        ? `translateY(${fromTranslateY}px) scale(${fromScale})`
        : `scale(${fromScale})`;
    const midTransform = `translateY(0px) scale(${overshootScale})`;
    const restingTransform = `translateY(0px) scale(1)`;

    keyframes.push(`@keyframes ${name} {
  0%, ${start}% { opacity: 0; transform: ${fromTransform}; }
  ${mid}% { opacity: 1; transform: ${midTransform}; }
  ${end}%, ${clearStartPct}% { opacity: 1; transform: ${restingTransform}; }
  ${clearEndPct}%, 100% { opacity: 0; transform: ${fromTransform}; }
}`);

    rules.push(
      `.${prefix}-${i} { transform-box: fill-box; transform-origin: center; animation: ${name} ${durationSec}s cubic-bezier(0.22, 1, 0.36, 1) infinite; }`,
    );
  }

  return `${keyframes.join('\n')}\n${rules.join('\n')}`;
}

export function buildFadeKeyframes({
  className,
  durationSec = 12,
  appearStartPct = 2,
  appearEndPct = 8,
  clearStartPct = 88,
  clearEndPct = 95,
  fromTranslateY = 6,
}) {
  const name = `${className}-kf`;
  return `@keyframes ${name} {
  0%, ${appearStartPct}% { opacity: 0; transform: translateY(${fromTranslateY}px); }
  ${appearEndPct}%, ${clearStartPct}% { opacity: 1; transform: translateY(0px); }
  ${clearEndPct}%, 100% { opacity: 0; transform: translateY(${fromTranslateY}px); }
}
.${className} { transform-box: fill-box; transform-origin: center; animation: ${name} ${durationSec}s ease-out infinite; }`;
}

export const REDUCED_MOTION_CSS = `
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
}`;
