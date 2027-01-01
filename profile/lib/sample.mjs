function hashFloat(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const LEVELS = [
  'NONE',
  'FIRST_QUARTILE',
  'SECOND_QUARTILE',
  'THIRD_QUARTILE',
  'FOURTH_QUARTILE',
];

export function buildSampleData(username = '4nuxd') {
  const endDate = new Date(Date.UTC(2026, 11, 31));
  const totalDays = 53 * 7;
  const startDate = new Date(endDate.getTime() - (totalDays - 1) * 86400000);

  const days = [];
  for (let i = 0; i < totalDays; i += 1) {
    const dt = new Date(startDate.getTime() + i * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    // Deterministic 19-day longest streak window & active tail for visual demonstration.
    const inLongest = i >= 182 && i <= 200;
    const inCurrent = i >= totalDays - 7;
    const r = hashFloat(i + 42);

    let count = 0;
    if (inLongest) {
      count = 3 + Math.floor(r * 9);
    } else if (inCurrent) {
      count = 2 + Math.floor(r * 6);
    } else if (r > 0.42) {
      count = 1 + Math.floor(((r - 0.42) / 0.58) * 10);
    }

    const levelIdx =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 8 ? 3 : 4;
    days.push({ date: iso, count, level: LEVELS[levelIdx] });
  }

  const weeks = [];
  for (let w = 0; w < 53; w += 1) {
    weeks.push({ days: days.slice(w * 7, w * 7 + 7) });
  }

  const totalContributions = days.reduce((sum, d) => sum + d.count, 0);

  return {
    source: 'sample',
    isSample: true,
    username,
    stats: {
      commits: 842,
      pullRequests: 38,
      issues: 24,
      stars: 82,
      repos: 36,
      followers: 16,
    },
    languages: [
      { name: 'Python', color: '#3572A5', size: 460000, percent: 46 },
      { name: 'TypeScript', color: '#3178C6', size: 240000, percent: 24 },
      { name: 'JavaScript', color: '#F1E05A', size: 140000, percent: 14 },
      { name: 'Shell', color: '#89E051', size: 80000, percent: 8 },
      { name: 'PHP', color: '#4F5D95', size: 50000, percent: 5 },
      { name: 'Other', color: '#8B949E', size: 30000, percent: 3 },
    ],
    latestProjects: [
      {
        name: 'php2shell',
        url: `https://github.com/${username}/php2shell`,
        description: 'Authorized security research scanner and proof-of-concept testing toolkit.',
        language: 'Python',
        stars: 2,
        pushedAt: '2026-10-23T00:00:00Z',
        tags: ['security', 'scanner'],
      },
      {
        name: 'vanguard',
        url: `https://github.com/${username}/vanguard`,
        description: 'Lightweight browser extension surfacing live VirusTotal intelligence and IOCs inline.',
        language: 'JavaScript',
        stars: 0,
        pushedAt: '2026-09-19T00:00:00Z',
        tags: ['threat-intel', 'osint'],
      },
    ],
    calendar: {
      totalContributions,
      weeks,
    },
    streak: {
      totalContributions,
      longestStreak: {
        count: 19,
        start: days[182].date,
        end: days[200].date,
      },
      currentStreak: {
        count: 7,
        start: days[totalDays - 7].date,
        end: days[totalDays - 1].date,
      },
    },
  };
}
