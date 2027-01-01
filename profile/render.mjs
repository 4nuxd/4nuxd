import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLatestHeadingCard,
  renderLatestProjectCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeadingCard,
  renderPublicationCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard,
  renderThreatIntelHeadingCard,
  renderWriteupsHeadingCard,
} from './lib/cards.mjs';
import { buildEmbeddedFontCss } from './lib/font.mjs';
import { buildModePalette } from './lib/palette.mjs';
import { buildPortraitGrid } from './lib/portrait.mjs';
import { buildSampleData } from './lib/sample.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const PUBLICATIONS_PATH = path.join(__dirname, 'data', 'publications.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

function pictureTag({ baseName, alt, width }) {
  return [
    '<picture>',
    `  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${baseName}-dark.svg">`,
    `  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${baseName}-light.svg">`,
    `  <img src="profile/cards/${baseName}-light.svg" alt="${alt}" width="${width}">`,
    '</picture>',
  ].join('\n');
}

function buildReadme(config, latestProjects, featuredProjects, publications) {
  const latest = latestProjects.slice(0, 2);
  const projects = featuredProjects.slice(0, 4);
  const writeups = publications.writeups.slice(0, 2);
  const intelFeed = publications.feed.slice(0, 2);
  const darkweb = publications.darkweb.slice(0, 2);
  const research = publications.research.slice(0, 2);
  const links = config.links.slice(0, 4);
  const escAttr = (s) => String(s ?? '').replace(/"/g, '&quot;');

  const latestLink = (idx) => {
    const p = latest[idx];
    return `<a href="${escAttr(p.url)}">\n${pictureTag({
      baseName: `latest-${idx + 1}`,
      alt: `${escAttr(p.name)} — ${escAttr(p.description)}`,
      width: '49%',
    })}\n</a>`;
  };

  const pubLink = (item, baseName) => `<a href="${escAttr(item.link)}">\n${pictureTag({
    baseName,
    alt: `${escAttr(item.title)} — ${escAttr(item.source)}`,
    width: '49%',
  })}\n</a>`;

  const projectLink = (idx) => {
    const p = projects[idx];
    return `<a href="${escAttr(p.url)}">\n${pictureTag({
      baseName: `project-${idx + 1}`,
      alt: `${escAttr(p.name)} — ${escAttr(p.description)}`,
      width: '49%',
    })}\n</a>`;
  };

  const buttonLink = (idx) => {
    const l = links[idx];
    return `<a href="${escAttr(l.url)}">\n${pictureTag({
      baseName: `link-${idx + 1}`,
      alt: `${escAttr(l.name)}: ${escAttr(l.label)}`,
      width: '23%',
    })}\n</a>`;
  };

  return `<div align="center">

${pictureTag({
  baseName: 'header',
  alt: `${escAttr(config.headerName)} (@${escAttr(config.username)}) — ${escAttr(config.role)}`,
  width: '100%',
})}

${pictureTag({
  baseName: 'about',
  alt: `About ${escAttr(config.username)} formatted as git log --graph commits`,
  width: '100%',
})}

${pictureTag({
  baseName: 'stack',
  alt: `${escAttr(config.username)} tech stack`,
  width: '100%',
})}

<p align="center">
${pictureTag({
  baseName: 'stats',
  alt: `${escAttr(config.username)} GitHub commits, PRs, issues, stars and repos`,
  width: '49%',
})}
${pictureTag({
  baseName: 'languages',
  alt: `${escAttr(config.username)} top programming languages 10x10 percentage grid`,
  width: '49%',
})}
</p>

${pictureTag({
  baseName: 'streak',
  alt: `${escAttr(config.username)} contribution graph and streak stats`,
  width: '100%',
})}

${pictureTag({
  baseName: 'latest-heading',
  alt: 'Latest Public Projects',
  width: '100%',
})}

<p align="center">
${latest.map((_, i) => latestLink(i)).join('\n')}
</p>

${pictureTag({
  baseName: 'projects-heading',
  alt: 'Featured Projects',
  width: '100%',
})}

<p align="center">
${projectLink(0)}
${projectLink(1)}
</p>

<p align="center">
${projectLink(2)}
${projectLink(3)}
</p>

${pictureTag({
  baseName: 'writeups-heading',
  alt: 'Latest Writeups on 4nuxd.one',
  width: '100%',
})}

<p align="center">
${writeups.map((item, i) => pubLink(item, `writeup-${i + 1}`)).join('\n')}
</p>

${pictureTag({
  baseName: 'threatintel-heading',
  alt: 'Threat Intel on threxar.4nuxd.one',
  width: '100%',
})}

<p align="center">
${intelFeed.map((item, i) => pubLink(item, `intel-feed-${i + 1}`)).join('\n')}
</p>

<p align="center">
${darkweb.map((item, i) => pubLink(item, `darkweb-${i + 1}`)).join('\n')}
</p>

<p align="center">
${research.map((item, i) => pubLink(item, `research-${i + 1}`)).join('\n')}
</p>

<p align="center">
${links.map((_, i) => buttonLink(i)).join('\n')}
</p>

${pictureTag({
  baseName: 'footer',
  alt: 'git push origin main — Everything up-to-date',
  width: '100%',
})}

</div>
`;
}

async function loadData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && parsed.stats && parsed.calendar) {
      return { ...parsed, isSample: false };
    }
  } catch {
    // Fallback to deterministic sample data when profile/data/github.json is absent.
  }
  return buildSampleData(username);
}

async function writeCardPair(baseName, renderFn) {
  for (const mode of ['light', 'dark']) {
    // First pass collects the exact characters rendered so JetBrains Mono is subsetted per card.
    const probe = renderFn(mode, '');
    const fontFaceCss = await buildEmbeddedFontCss(probe.textUsed);
    const final = renderFn(mode, fontFaceCss);
    const outFile = path.join(CARDS_DIR, `${baseName}-${mode}.svg`);
    await fs.writeFile(outFile, final.svg, 'utf8');
  }
}

async function loadPublications(data, sampleFallback) {
  let filePub = null;
  try {
    filePub = JSON.parse(await fs.readFile(PUBLICATIONS_PATH, 'utf8'));
  } catch {
    // Ignore when publications.json has not been fetched yet.
  }

  const candidate = filePub && !filePub.isSample ? filePub : data.publications || filePub;
  const fallback = sampleFallback.publications;
  const pick = (key) =>
    candidate?.[key]?.length ? candidate[key].slice(0, 2) : fallback[key].slice(0, 2);

  const hasLive = Boolean(
    candidate &&
      !candidate.isSample &&
      (candidate.writeups?.length ||
        candidate.feed?.length ||
        candidate.darkweb?.length ||
        candidate.research?.length),
  );

  return {
    isSample: !hasLive,
    writeups: pick('writeups'),
    feed: pick('feed'),
    darkweb: pick('darkweb'),
    research: pick('research'),
  };
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const data = await loadData(config.username);
  const photoPath = path.resolve(ROOT, config.photo);
  const portraitGrid = await buildPortraitGrid(photoPath, config.photoCrop);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const palettes = {
    light: buildModePalette(config, 'light'),
    dark: buildModePalette(config, 'dark'),
  };

  await writeCardPair('header', (mode, fontFaceCss) =>
    renderHeaderCard({ config, palette: palettes[mode], portraitGrid, fontFaceCss }),
  );
  await writeCardPair('about', (mode, fontFaceCss) =>
    renderAboutCard({ config, data, palette: palettes[mode], fontFaceCss }),
  );
  await writeCardPair('stack', (mode, fontFaceCss) =>
    renderStackCard({ config, palette: palettes[mode], fontFaceCss }),
  );
  await writeCardPair('stats', (mode, fontFaceCss) =>
    renderStatsCard({ data, palette: palettes[mode], fontFaceCss }),
  );
  await writeCardPair('languages', (mode, fontFaceCss) =>
    renderLanguagesCard({ data, palette: palettes[mode], fontFaceCss }),
  );
  await writeCardPair('streak', (mode, fontFaceCss) =>
    renderStreakCard({ data, palette: palettes[mode], fontFaceCss }),
  );

  const sampleFallback = buildSampleData(config.username);
  const latestProjects = (
    data.latestProjects?.length ? data.latestProjects : sampleFallback.latestProjects
  ).slice(0, 2);
  await writeCardPair('latest-heading', (mode, fontFaceCss) =>
    renderLatestHeadingCard({ config, data, palette: palettes[mode], fontFaceCss }),
  );
  for (let i = 0; i < latestProjects.length; i += 1) {
    await writeCardPair(`latest-${i + 1}`, (mode, fontFaceCss) =>
      renderLatestProjectCard({
        project: latestProjects[i],
        index: i,
        isSample: data.isSample,
        palette: palettes[mode],
        fontFaceCss,
      }),
    );
  }

  await writeCardPair('projects-heading', (mode, fontFaceCss) =>
    renderProjectsHeadingCard({ config, palette: palettes[mode], fontFaceCss }),
  );

  const usePinned =
    config.autoFeaturedFromPinned && !data.isSample && data.pinnedProjects?.length;
  const projects = [
    ...(usePinned ? data.pinnedProjects : []),
    ...(config.projects || []),
  ]
    .filter((p, idx, arr) => p && arr.findIndex((x) => x.name === p.name) === idx)
    .slice(0, 4);

  for (let i = 0; i < projects.length; i += 1) {
    await writeCardPair(`project-${i + 1}`, (mode, fontFaceCss) =>
      renderProjectCard({ project: projects[i], index: i, palette: palettes[mode], fontFaceCss }),
    );
  }

  const publications = await loadPublications(data, sampleFallback);
  await writeCardPair('writeups-heading', (mode, fontFaceCss) =>
    renderWriteupsHeadingCard({ config, publications, palette: palettes[mode], fontFaceCss }),
  );
  for (let i = 0; i < publications.writeups.length; i += 1) {
    await writeCardPair(`writeup-${i + 1}`, (mode, fontFaceCss) =>
      renderPublicationCard({
        item: publications.writeups[i],
        index: i,
        isSample: publications.isSample,
        palette: palettes[mode],
        fontFaceCss,
      }),
    );
  }

  await writeCardPair('threatintel-heading', (mode, fontFaceCss) =>
    renderThreatIntelHeadingCard({ config, publications, palette: palettes[mode], fontFaceCss }),
  );
  const intelGroups = [
    ['intel-feed', publications.feed],
    ['darkweb', publications.darkweb],
    ['research', publications.research],
  ];
  for (const [prefix, items] of intelGroups) {
    for (let i = 0; i < items.length; i += 1) {
      await writeCardPair(`${prefix}-${i + 1}`, (mode, fontFaceCss) =>
        renderPublicationCard({
          item: items[i],
          index: i,
          isSample: publications.isSample,
          palette: palettes[mode],
          fontFaceCss,
        }),
      );
    }
  }

  const links = config.links.slice(0, 4);
  for (let i = 0; i < links.length; i += 1) {
    await writeCardPair(`link-${i + 1}`, (mode, fontFaceCss) =>
      renderLinkCard({ link: links[i], index: i, palette: palettes[mode], fontFaceCss }),
    );
  }

  await writeCardPair('footer', (mode, fontFaceCss) =>
    renderFooterCard({ config, palette: palettes[mode], fontFaceCss }),
  );

  const svgCount = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith('.svg')).length;
  await fs.writeFile(README_PATH, buildReadme(config, latestProjects, projects, publications), 'utf8');
  console.log(
    `Rendered ${svgCount} SVG cards into profile/cards/ and updated README.md (${data.isSample ? 'using sample data' : 'using fetched GitHub data'}).`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
