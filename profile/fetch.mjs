import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dns.setDefaultResultOrder('ipv4first');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');
const GRAPHQL_URL = 'https://api.github.com/graphql';

const USER_SUMMARY_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    createdAt
    followers {
      totalCount
    }
    pullRequests(states: [OPEN, CLOSED, MERGED]) {
      totalCount
    }
    issues(states: [OPEN, CLOSED]) {
      totalCount
    }
    repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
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
        isArchived
        stargazerCount
        forkCount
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

  // Current streak: allow today (the final day) to have 0 contributions if yesterday was active.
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
    repos.push(...conn.nodes);
    if (!conn.pageInfo.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }
  return repos;
}

async function main() {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  if (!token) {
    console.log('GITHUB_TOKEN is not set. Skipping GitHub GraphQL fetch (render will use sample data if github.json is absent).');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const login = config.username;
  if (!login) {
    throw new Error('profile/config.json is missing "username".');
  }

  const summary = await graphql(token, USER_SUMMARY_QUERY, { login });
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

  const latestProjects = repos
    .filter((r) => !r.isArchived && r.name.toLowerCase() !== login.toLowerCase())
    .sort((a, b) => {
      const ta = Math.max(Date.parse(a.pushedAt || 0), Date.parse(a.createdAt || 0));
      const tb = Math.max(Date.parse(b.pushedAt || 0), Date.parse(b.createdAt || 0));
      return tb - ta;
    })
    .slice(0, 2)
    .map((r) => ({
      name: r.name,
      url: r.url,
      description: (r.description || 'Public repository on GitHub.').trim(),
      language: r.primaryLanguage?.name || 'Code',
      stars: r.stargazerCount ?? 0,
      pushedAt: r.pushedAt,
      createdAt: r.createdAt,
      tags: (r.repositoryTopics?.nodes || [])
        .map((n) => n.topic?.name)
        .filter(Boolean)
        .slice(0, 2),
    }));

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
    fetchedAt: new Date().toISOString(),
    username: user.login,
    profile: {
      name: user.name,
      followers: user.followers.totalCount,
      createdAt: user.createdAt,
    },
    stats: {
      commits: lifetimeCommits,
      pullRequests: user.pullRequests.totalCount,
      issues: user.issues.totalCount,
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
    calendar: {
      totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
      weeks,
    },
    streak,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`Saved GitHub data for ${login} to ${path.relative(ROOT, OUT_PATH)}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
