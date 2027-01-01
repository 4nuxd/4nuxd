import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSampleData } from './lib/sample.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CARDS_DIR = path.join(__dirname, 'cards');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const PUBLICATIONS_PATH = path.join(__dirname, 'data', 'publications.json');
const PORT = Number(process.env.PORT || 4173);

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderColumn(mode, config, latestProjects, featuredProjects, publications) {
  const latest = latestProjects.slice(0, 2);
  const projects = featuredProjects.slice(0, 4);
  const writeups = publications.writeups.slice(0, 2);
  const intelFeed = publications.feed.slice(0, 2);
  const darkweb = publications.darkweb.slice(0, 2);
  const research = publications.research.slice(0, 2);
  const links = config.links.slice(0, 4);
  const suffix = mode;

  return `
    <div class="readme-frame theme-${mode}">
      <div class="frame-header">
        <span class="dot"></span>
        <span>${mode === 'light' ? 'GitHub Light (896px README width)' : 'GitHub Dark (896px README width)'}</span>
      </div>
      <article class="markdown-body">
        <p class="row-full">
          <img src="/cards/header-${suffix}.svg" alt="${esc(config.headerName)} profile header" width="100%" />
        </p>
        <p class="row-full">
          <img src="/cards/about-${suffix}.svg" alt="About ${esc(config.username)} git log" width="100%" />
        </p>
        <p class="row-full">
          <img src="/cards/stack-${suffix}.svg" alt="Tech stack" width="100%" />
        </p>
        <p class="row-pair">
          <img src="/cards/stats-${suffix}.svg" alt="GitHub stats" width="49%" />
          <img src="/cards/languages-${suffix}.svg" alt="Top languages" width="49%" />
        </p>
        <p class="row-full">
          <img src="/cards/streak-${suffix}.svg" alt="Contribution graph and streak" width="100%" />
        </p>
        <p class="row-full">
          <img src="/cards/latest-heading-${suffix}.svg" alt="Latest Public Projects" width="100%" />
        </p>
        <p class="row-pair">
          <a href="${esc(latest[0].url)}" target="_blank" rel="noreferrer"><img src="/cards/latest-1-${suffix}.svg" alt="${esc(latest[0].name)}" width="49%" /></a>
          <a href="${esc(latest[1].url)}" target="_blank" rel="noreferrer"><img src="/cards/latest-2-${suffix}.svg" alt="${esc(latest[1].name)}" width="49%" /></a>
        </p>
        <p class="row-full">
          <img src="/cards/projects-heading-${suffix}.svg" alt="Projects" width="100%" />
        </p>
        <p class="row-pair">
          <a href="${esc(projects[0].url)}" target="_blank" rel="noreferrer"><img src="/cards/project-1-${suffix}.svg" alt="${esc(projects[0].name)}" width="49%" /></a>
          <a href="${esc(projects[1].url)}" target="_blank" rel="noreferrer"><img src="/cards/project-2-${suffix}.svg" alt="${esc(projects[1].name)}" width="49%" /></a>
        </p>
        <p class="row-pair">
          <a href="${esc(projects[2].url)}" target="_blank" rel="noreferrer"><img src="/cards/project-3-${suffix}.svg" alt="${esc(projects[2].name)}" width="49%" /></a>
          <a href="${esc(projects[3].url)}" target="_blank" rel="noreferrer"><img src="/cards/project-4-${suffix}.svg" alt="${esc(projects[3].name)}" width="49%" /></a>
        </p>
        <p class="row-full">
          <img src="/cards/writeups-heading-${suffix}.svg" alt="Latest Writeups" width="100%" />
        </p>
        <p class="row-pair">
          <a href="${esc(writeups[0].link)}" target="_blank" rel="noreferrer"><img src="/cards/writeup-1-${suffix}.svg" alt="${esc(writeups[0].title)}" width="49%" /></a>
          <a href="${esc(writeups[1].link)}" target="_blank" rel="noreferrer"><img src="/cards/writeup-2-${suffix}.svg" alt="${esc(writeups[1].title)}" width="49%" /></a>
        </p>
        <p class="row-full">
          <img src="/cards/threatintel-heading-${suffix}.svg" alt="Threat Intel" width="100%" />
        </p>
        <p class="row-pair">
          <a href="${esc(intelFeed[0].link)}" target="_blank" rel="noreferrer"><img src="/cards/intel-feed-1-${suffix}.svg" alt="${esc(intelFeed[0].title)}" width="49%" /></a>
          <a href="${esc(intelFeed[1].link)}" target="_blank" rel="noreferrer"><img src="/cards/intel-feed-2-${suffix}.svg" alt="${esc(intelFeed[1].title)}" width="49%" /></a>
        </p>
        <p class="row-pair">
          <a href="${esc(darkweb[0].link)}" target="_blank" rel="noreferrer"><img src="/cards/darkweb-1-${suffix}.svg" alt="${esc(darkweb[0].title)}" width="49%" /></a>
          <a href="${esc(darkweb[1].link)}" target="_blank" rel="noreferrer"><img src="/cards/darkweb-2-${suffix}.svg" alt="${esc(darkweb[1].title)}" width="49%" /></a>
        </p>
        <p class="row-pair">
          <a href="${esc(research[0].link)}" target="_blank" rel="noreferrer"><img src="/cards/research-1-${suffix}.svg" alt="${esc(research[0].title)}" width="49%" /></a>
          <a href="${esc(research[1].link)}" target="_blank" rel="noreferrer"><img src="/cards/research-2-${suffix}.svg" alt="${esc(research[1].title)}" width="49%" /></a>
        </p>
        <p class="row-links">
          ${links
            .map(
              (link, i) =>
                `<a href="${esc(link.url)}" target="_blank" rel="noreferrer"><img src="/cards/link-${i + 1}-${suffix}.svg" alt="${esc(link.name)}" width="23%" /></a>`,
            )
            .join('\n          ')}
        </p>
        <p class="row-full">
          <img src="/cards/footer-${suffix}.svg" alt="git push origin main footer" width="100%" />
        </p>
      </article>
    </div>
  `;
}

async function buildHtml() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const sample = buildSampleData(config.username);
  let latestProjects = sample.latestProjects;
  let featuredProjects = config.projects.slice(0, 4);
  let publications = sample.publications;
  let parsedGithub = null;
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    parsedGithub = JSON.parse(raw);
    if (parsedGithub?.latestProjects?.length) {
      latestProjects = parsedGithub.latestProjects;
    }
    if (config.autoFeaturedFromPinned && parsedGithub?.pinnedProjects?.length) {
      featuredProjects = [
        ...parsedGithub.pinnedProjects,
        ...config.projects,
      ]
        .filter((p, idx, arr) => p && arr.findIndex((x) => x.name === p.name) === idx)
        .slice(0, 4);
    }
  } catch {
    // Use sample latestProjects and config projects when github.json is absent.
  }
  try {
    const pubRaw = await fs.readFile(PUBLICATIONS_PATH, 'utf8');
    const pubParsed = JSON.parse(pubRaw);
    if (pubParsed && !pubParsed.isSample) {
      publications = {
        writeups: pubParsed.writeups?.length ? pubParsed.writeups : sample.publications.writeups,
        feed: pubParsed.feed?.length ? pubParsed.feed : sample.publications.feed,
        darkweb: pubParsed.darkweb?.length ? pubParsed.darkweb : sample.publications.darkweb,
        research: pubParsed.research?.length ? pubParsed.research : sample.publications.research,
      };
    } else if (parsedGithub?.publications && !parsedGithub.publications.isSample) {
      publications = parsedGithub.publications;
    }
  } catch {
    if (parsedGithub?.publications && !parsedGithub.publications.isSample) {
      publications = parsedGithub.publications;
    }
  }
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(config.username)} — GitHub Profile Cards Preview</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 20px 60px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #161b22;
      color: #e6edf3;
    }
    .toolbar {
      max-width: 960px;
      margin: 0 auto 24px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 12px;
      background: #0d1117;
      border: 1px solid #30363d;
    }
    .toolbar h1 {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
    }
    .toolbar .controls {
      display: flex;
      gap: 8px;
    }
    .toolbar button {
      appearance: none;
      border: 1px solid #30363d;
      background: #21262d;
      color: #e6edf3;
      padding: 6px 12px;
      border-radius: 8px;
      font-size: 13px;
      cursor: pointer;
    }
    .toolbar button.active {
      background: #e1141a;
      border-color: #ff5a5e;
      color: #fff;
      font-weight: 600;
    }
    .stage {
      display: flex;
      flex-direction: column;
      gap: 32px;
      align-items: center;
    }
    .stage.side-by-side {
      flex-direction: row;
      flex-wrap: wrap;
      justify-content: center;
      align-items: flex-start;
    }
    .stage.side-by-side .readme-frame {
      width: min(896px, calc(50vw - 36px));
    }
    .readme-frame {
      width: 100%;
      max-width: 896px;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #30363d;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
    }
    .readme-frame.theme-light {
      background: #ffffff;
      color: #1f2328;
      border-color: #d0d7de;
    }
    .readme-frame.theme-dark {
      background: #0d1117;
      color: #e6edf3;
      border-color: #30363d;
    }
    .frame-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 16px;
      font-size: 12px;
      font-weight: 600;
      border-bottom: 1px solid rgba(127, 127, 127, 0.25);
    }
    .frame-header .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #e1141a;
    }
    .markdown-body {
      padding: 24px 32px;
    }
    .markdown-body p {
      margin: 0 0 12px;
      text-align: center;
    }
    .markdown-body p:last-child {
      margin-bottom: 0;
    }
    .markdown-body a {
      text-decoration: none;
    }
    .markdown-body img {
      vertical-align: top;
      height: auto;
      display: inline-block;
    }
    .row-pair, .row-links {
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      gap: 1.5%;
    }
    .row-pair > a {
      display: block;
      width: 49.2%;
      text-decoration: none;
    }
    .row-links > a {
      display: block;
      width: 23.5%;
      text-decoration: none;
    }
    .row-pair > img { width: 49.2%; }
    .row-pair > a > img,
    .row-links > a > img { width: 100%; display: block; }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>@${esc(config.username)} — README SVG Cards Preview (896px GitHub width)</h1>
    <div class="controls">
      <button data-view="both" class="active">Both (896px)</button>
      <button data-view="split">Side by Side</button>
      <button data-view="light">Light Only</button>
      <button data-view="dark">Dark Only</button>
    </div>
  </div>
  <main id="stage" class="stage">
    ${renderColumn('light', config, latestProjects, featuredProjects, publications)}
    ${renderColumn('dark', config, latestProjects, featuredProjects, publications)}
  </main>
  <script>
    const stage = document.getElementById('stage');
    const light = stage.querySelector('.theme-light');
    const dark = stage.querySelector('.theme-dark');
    document.querySelectorAll('.controls button').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.controls button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const v = btn.dataset.view;
        stage.classList.toggle('side-by-side', v === 'split');
        light.classList.toggle('hidden', v === 'dark');
        dark.classList.toggle('hidden', v === 'light');
      });
    });
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      const html = await buildHtml();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }

    if (urlPath.startsWith('/cards/')) {
      const filename = path.basename(urlPath);
      if (!filename.endsWith('.svg')) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const svg = await fs.readFile(path.join(CARDS_DIR, filename), 'utf8');
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(svg);
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(err.stack || err.message);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Profile card preview running at http://127.0.0.1:${PORT}/ (Ctrl+C to stop)`);
});
