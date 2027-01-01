import * as simpleIcons from 'simple-icons';

const SLUG_MAP = new Map();
for (const value of Object.values(simpleIcons)) {
  if (value && typeof value === 'object' && value.slug && value.path) {
    SLUG_MAP.set(value.slug.toLowerCase(), value);
  }
}

const SLUG_ALIASES = {
  bash: 'gnubash',
  nextjs: 'nextdotjs',
  nodejs: 'nodedotjs',
  postgres: 'postgresql',
  gcp: 'googlecloud',
  k8s: 'kubernetes',
  'c++': 'cplusplus',
  cpp: 'cplusplus',
};

// Simple line icons (24x24 viewBox) used when simple-icons does not ship a logo.
const LINE_ICONS = {
  csharp: `
    <polygon points="12,2.5 20.2,7.25 20.2,16.75 12,21.5 3.8,16.75 3.8,7.25" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M10.8 9.2a3.3 3.3 0 1 0 0 5.6" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M14.2 9.2v5.6M16.6 9.2v5.6M13 10.9h4.8M13 13.1h4.8" fill="none" stroke="COLOR" stroke-width="1.5" stroke-linecap="round"/>
  `,
  amazonwebservices: `
    <path d="M6.8 14.5h10.5a3.2 3.2 0 0 0 .4-6.37A4.8 4.8 0 0 0 8.4 7a3.8 3.8 0 0 0-1.6 7.5Z" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M5 17.8c4.2 2.4 9.8 2.4 14 0" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M16.8 16.5l2.4 1.2-1.2 2.4" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  aws: null, // redirects to amazonwebservices below
  microsoftazure: `
    <path d="M10.6 4.2L4.2 19.2h4.4l2.1-5.2h4.6l-3.2 5.2h7.7L13.5 4.2h-2.9Z" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M8.8 14l2.7-6.6" fill="none" stroke="COLOR" stroke-width="1.6" stroke-linecap="round"/>
  `,
  azure: null,
  linkedin: `
    <rect x="3" y="3" width="18" height="18" rx="3.5" fill="none" stroke="COLOR" stroke-width="1.8"/>
    <path d="M8 10.5V16.5" fill="none" stroke="COLOR" stroke-width="1.9" stroke-linecap="round"/>
    <circle cx="8" cy="7.5" r="1" fill="COLOR"/>
    <path d="M12 16.5V10.5M12 12.6c0-1.5 1.1-2.3 2.4-2.3 1.4 0 2.1.9 2.1 2.4v3.8" fill="none" stroke="COLOR" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  mail: `
    <rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="COLOR" stroke-width="1.8"/>
    <path d="M4.2 6.8L12 13l7.8-6.2" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  email: null,
  fallback: `
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="none" stroke="COLOR" stroke-width="1.8"/>
    <path d="M7.5 9.5l3 2.5-3 2.5M12.5 14.5h4" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  `,
};
LINE_ICONS.aws = LINE_ICONS.amazonwebservices;
LINE_ICONS.azure = LINE_ICONS.microsoftazure;
LINE_ICONS.email = LINE_ICONS.mail;

export function renderIconGroup({ slug, x, y, size, color }) {
  const raw = String(slug || '').toLowerCase().replace(/[^a-z0-9+]/g, '');
  const resolved = SLUG_ALIASES[raw] || raw;
  const si = SLUG_MAP.get(resolved) || SLUG_MAP.get(raw);
  const scale = +(size / 24).toFixed(4);

  if (si) {
    return `<g transform="translate(${x}, ${y}) scale(${scale})">
      <path d="${si.path}" fill="${color}"/>
    </g>`;
  }

  const lineSvg = LINE_ICONS[resolved] || LINE_ICONS[raw] || LINE_ICONS.fallback;
  return `<g transform="translate(${x}, ${y}) scale(${scale})">
    ${lineSvg.replace(/COLOR/g, color)}
  </g>`;
}
