function decodeEntities(text) {
  return String(text ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'");
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  // Unwrap nested CDATA segments (including split ]]]]><![CDATA[> escapes).
  let raw = m[1].replace(/\]\]\]\]><!\[CDATA\[>/g, ']]>');
  raw = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  raw = decodeEntities(raw);
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function parseRssItems(xml) {
  const items = [];
  const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRe.exec(String(xml || ''))) !== null) {
    const block = match[1];
    const title = extractTag(block, 'title');
    const link = extractTag(block, 'link');
    const description = extractTag(block, 'description');
    const pubDate = extractTag(block, 'pubDate');
    const category = extractTag(block, 'category');
    if (!title || !link) continue;
    const ts = Date.parse(pubDate);
    items.push({
      title,
      link,
      description,
      pubDate,
      timestamp: Number.isNaN(ts) ? 0 : ts,
      category,
    });
  }
  return items.sort((a, b) => b.timestamp - a.timestamp);
}

export async function fetchRssFeed(url, { filter, limit = 2, timeoutMs = 20000 } = {}) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': '4nuxd-profile-cards/1.0',
      Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`RSS fetch ${url} failed with HTTP ${res.status}`);
  }
  const xml = await res.text();
  const parsed = parseRssItems(xml);
  const filtered = typeof filter === 'function' ? parsed.filter(filter) : parsed;
  return filtered.slice(0, limit);
}
