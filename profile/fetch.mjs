import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchRssFeed } from './lib/rss.mjs';

dns.setDefaultResultOrder('ipv4first');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');
const PUBLICATIONS_PATH = path.join(DATA_DIR, 'publications.json');
const GRAPHQL_URL = 'https://api.github.com/graphql';

const USER_SUMMARY_QUERY = `
query($login: String!, $prQuery: String!, $issueQuery: String!) {
  user(login: $login) {
    login
    name
    createdAt
    followers {
      totalCount
    }
    repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
    }
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes {
        ... on Repository {
          name
          url
          description
          isPrivate
          stargazerCount
          primaryLanguage {
            name
            color
          }
          repositoryTopics(first: 3) {
            nodes {
              topic {
                name
              }
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalRepositoryContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
  publicPRs: search(query: $prQuery, type: ISSUE, first: 1) {
    issueCount
  }
  publicIssues: search(query: $issueQuery, type: ISSUE, first: 1) {
    issueCount
  }
}
`;

const YEAR_COMMITS_QUERY = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
    }
  }
}
`;

const REPOS_PAGE_QUERY = `
query($login: String!, $after: String) {
  user(login: $login) {
    repositories(
      first: 100
      after: $after
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: STARGAZERS, direction: DESC }
    ) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        url
        description
        createdAt
        pushedAt
        isPrivate
        isArchived
        stargazerCount
        forkCount
        primaryLanguage {
          name
          color
        }
        defaultBranchRef {
          target {
            ... on Commit {
              oid
              messageHeadline
              committedDate
            }
          }
        }
        repositoryTopics(first: 3) {
          nodes {
            topic {
              name
            }
          }
        }
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

async function graphql(token, query, variables) {
  const res = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': '4nuxd-profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${body.slice(0, 300)}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${json.errors.map((e) => e.message).join('; ')}`);
  }
  return json.data;
}

function computeStreaks(days) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const totalContributions = sorted.reduce((sum, d) => sum + d.contributionCount, 0);

  let longestCount = 0;
  let longestStart = null;
  let longestEnd = null;

  let runCount = 0;
  let runStart = null;

  for (const day of sorted) {
    if (day.contributionCount > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      if (runCount >= longestCount) {
        longestCount = runCount;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      runCount = 0;
      runStart = null;
    }
  }

  let currentCount = 0;
  let currentStart = null;
  let currentEnd = null;
  let idx = sorted.length - 1;
  if (idx >= 0 && sorted[idx].contributionCount === 0) {
    idx -= 1;
  }
  if (idx >= 0 && sorted[idx].contributionCount > 0) {
    currentEnd = sorted[idx].date;
    while (idx >= 0 && sorted[idx].contributionCount > 0) {
      currentStart = sorted[idx].date;
      currentCount += 1;
      idx -= 1;
    }
  }

  return {
    totalContributions,
    longestStreak: {
      count: longestCount,
      start: longestStart,
      end: longestEnd,
    },
    currentStreak: {
      count: currentCount,
      start: currentStart,
      end: currentEnd,
    },
  };
}

function formatRelativeOrDate(iso) {
  if (!iso) return 'recent';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'recent';
  const diffDays = Math.floor((Date.now() - dt.getTime()) / 86400000);
  if (diffDays <= 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function buildPublicAboutCommits(publicRepos, config, createdAtIso) {
  const fallback = Array.isArray(config.about) ? config.about : [];
  const newest = publicRepos[0];
  const second = publicRepos[1];
  const startYear = createdAtIso ? String(new Date(createdAtIso).getUTCFullYear()) : '2024';

  const row0 = newest
    ? {
        message: `feat(${newest.name}): ${newest.commitHeadline || newest.description || 'public repository update'}`,
        date: formatRelativeOrDate(newest.committedDate || newest.pushedAt),
      }
    : fallback[0] || { message: 'feat: building open-source security tools', date: 'today' };

  const row1 = fallback[1] || {
    message: 'chore: learning Rust, C# & detection engineering',
    date: 'this week',
  };

  const row2 = second
    ? {
        message: `ship(${second.name}): ${second.description || second.commitHeadline || 'public release'}`,
        date: formatRelativeOrDate(second.pushedAt || second.createdAt),
      }
    : fallback[2] || { message: 'ship: public security repositories', date: 'last month' };

  const row3 = fallback[3]
    ? { message: fallback[3].message, date: startYear }
    : { message: 'init: joined GitHub & started public security labs', date: startYear };

  return [row0, row1, row2, row3];
}

async function fetchLifetimeCommits(token, login, createdAtIso) {
  const startYear = new Date(createdAtIso).getUTCFullYear();
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  let total = 0;

  for (let year = startYear; year <= currentYear; year += 1) {
    const from = year === startYear ? createdAtIso : `${year}-01-01T00:00:00Z`;
    const to = year === currentYear ? now.toISOString() : `${year}-12-31T23:59:59Z`;
    const data = await graphql(token, YEAR_COMMITS_QUERY, { login, from, to });
    total += data?.user?.contributionsCollection?.totalCommitContributions ?? 0;
  }

  return total;
}

async function fetchAllPublicRepos(token, login) {
  const repos = [];
  let after = null;
  while (true) {
    const data = await graphql(token, REPOS_PAGE_QUERY, { login, after });
    const conn = data?.user?.repositories;
    if (!conn) break;
    repos.push(...conn.nodes.filter((r) => !r.isPrivate));
    if (!conn.pageInfo.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }
  return repos;
}

async function fetchPublications(config) {
  const pubCfg = config.publications || {};
  const specs = [
    {
      key: 'writeups',
      url: pubCfg.writeupsFeed || 'https://4nuxd.one/feed.xml',
      source: '4nuxd.one',
      kind: 'WRITEUP',
      defaultCategory: 'Writeup',
      filter: () => true,
    },
    {
      key: 'feed',
      url: pubCfg.threatIntelFeed || 'https://threxar.4nuxd.one/rss.xml',
      source: 'threxar.4nuxd.one',
      kind: 'FEED',
      defaultCategory: 'Threat Feed',
      filter: (item) => item.link.includes('/feed/'),
    },
    {
      key: 'darkweb',
      url: pubCfg.darkWebFeed || 'https://threxar.4nuxd.one/dark-web-monitoring/rss.xml',
      source: 'threxar.4nuxd.one',
      kind: 'DARK WEB',
      defaultCategory: 'Dark Web',
      filter: () => true,
    },
    {
      key: 'research',
      url: pubCfg.researchFeed || 'https://threxar.4nuxd.one/research/rss.xml',
      source: 'threxar.4nuxd.one',
      kind: 'RESEARCH',
      defaultCategory: 'Research',
      filter: () => true,
    },
  ];

  const results = {};
  let anyFetched = false;

  await Promise.all(
    specs.map(async (s) => {
      try {
        const items = await fetchRssFeed(s.url, { filter: s.filter, limit: 2, timeoutMs: 25000 });
        results[s.key] = items.map((item) => ({
          title: item.title,
          link: item.link,
          description: item.description,
          pubDate: item.pubDate,
          category: item.category || s.defaultCategory,
          source: s.source,
          kind: s.kind,
        }));
        if (items.length > 0) anyFetched = true;
      } catch (err) {
        console.warn(`Warning: failed to fetch ${s.key} RSS (${s.url}): ${err.message}`);
        results[s.key] = [];
      }
    }),
  );

  return {
    fetchedAt: new Date().toISOString(),
    isSample: !anyFetched,
    ...results,
  };
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const publications = await fetchPublications(config);
  if (!publications.isSample) {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(PUBLICATIONS_PATH, `${JSON.stringify(publications, null, 2)}\n`, 'utf8');
    console.log(`Saved public RSS feeds (writeups/feed/darkweb/research) to ${path.relative(ROOT, PUBLICATIONS_PATH)}.`);
  }

  const token = (process.env.GITHUB_TOKEN || '').trim();
  if (!token) {
    console.log('GITHUB_TOKEN is not set. Skipping GitHub GraphQL fetch (render will use sample data if github.json is absent).');
    process.exit(0);
  }

  const login = config.username;
  if (!login) {
    throw new Error('profile/config.json is missing "username".');
  }

  const summary = await graphql(token, USER_SUMMARY_QUERY, {
    login,
    prQuery: `author:${login} is:pr is:public`,
    issueQuery: `author:${login} is:issue is:public`,
  });
  const user = summary?.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  const [repos, lifetimeCommits] = await Promise.all([
    fetchAllPublicRepos(token, login),
    fetchLifetimeCommits(token, login, user.createdAt),
  ]);

  let totalStars = 0;
  const languageMap = new Map();

  for (const repo of repos) {
    totalStars += repo.stargazerCount ?? 0;
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = languageMap.get(name) || {
        name,
        color: edge.node?.color || '#8b949e',
        size: 0,
      };
      prev.size += edge.size ?? 0;
      languageMap.set(name, prev);
    }
  }

  const languages = [...languageMap.values()].sort((a, b) => b.size - a.size);
  const totalLanguageBytes = languages.reduce((sum, l) => sum + l.size, 0);

  const sortedPublicRepos = repos
    .filter((r) => !r.isArchived && !r.isPrivate && r.name.toLowerCase() !== login.toLowerCase())
    .sort((a, b) => {
      const ta = Math.max(Date.parse(a.pushedAt || 0), Date.parse(a.createdAt || 0));
      const tb = Math.max(Date.parse(b.pushedAt || 0), Date.parse(b.createdAt || 0));
      return tb - ta;
    })
    .map((r) => ({
      name: r.name,
      url: r.url,
      description: (r.description || 'Public repository on GitHub.').trim(),
      language: r.primaryLanguage?.name || 'Code',
      stars: r.stargazerCount ?? 0,
      pushedAt: r.pushedAt,
      createdAt: r.createdAt,
      commitHeadline: r.defaultBranchRef?.target?.messageHeadline || '',
      committedDate: r.defaultBranchRef?.target?.committedDate || '',
      tags: (r.repositoryTopics?.nodes || [])
        .map((n) => n.topic?.name)
        .filter(Boolean)
        .slice(0, 2),
    }));

  const latestProjects = sortedPublicRepos.slice(0, 2);
  const pinnedProjects = (user.pinnedItems?.nodes || [])
    .filter((r) => r && r.name && !r.isPrivate)
    .slice(0, 4)
    .map((r) => {
      const topics = (r.repositoryTopics?.nodes || [])
        .map((n) => n.topic?.name)
        .filter(Boolean)
        .slice(0, 3);
      const lang = r.primaryLanguage?.name || 'Code';
      const fallbackTags = topics.length
        ? topics
        : [lang, r.stargazerCount > 0 ? `${r.stargazerCount} stars` : 'Pinned'].filter(Boolean);
      return {
        name: r.name,
        url: r.url,
        description: (r.description || 'Pinned public repository on GitHub.').trim(),
        language: lang,
        stars: r.stargazerCount ?? 0,
        tags: fallbackTags.slice(0, 3),
      };
    });
  const aboutCommits = buildPublicAboutCommits(sortedPublicRepos, config, user.createdAt);

  const weeks = user.contributionsCollection.contributionCalendar.weeks.map((w) => ({
    days: w.contributionDays.map((d) => ({
      date: d.date,
      count: d.contributionCount,
      level: d.contributionLevel,
    })),
  }));
  const flatDays = weeks.flatMap((w) =>
    w.days.map((d) => ({ date: d.date, contributionCount: d.count })),
  );
  const streak = computeStreaks(flatDays);

  const payload = {
    source: 'github',
    visibility: 'public-only',
    fetchedAt: new Date().toISOString(),
    username: user.login,
    profile: {
      name: user.name,
      followers: user.followers.totalCount,
      createdAt: user.createdAt,
    },
    stats: {
      commits: lifetimeCommits,
      pullRequests: summary?.publicPRs?.issueCount ?? 0,
      issues: summary?.publicIssues?.issueCount ?? 0,
      stars: totalStars,
      repos: user.repositories.totalCount,
      followers: user.followers.totalCount,
    },
    languages: languages.map((lang) => ({
      name: lang.name,
      color: lang.color,
      size: lang.size,
      percent: totalLanguageBytes > 0 ? (lang.size / totalLanguageBytes) * 100 : 0,
    })),
    latestProjects,
    pinnedProjects,
    aboutCommits,
    publications,
    calendar: {
      totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
      weeks,
    },
    streak,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`Saved public GitHub data for ${login} to ${path.relative(ROOT, OUT_PATH)}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
