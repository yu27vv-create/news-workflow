import axios from 'axios';
import RssParser from 'rss-parser';
import * as cheerio from 'cheerio';
import { NEWS_SOURCES, MAX_PER_CATEGORY } from './config.js';

const rssParser = new RssParser();

const seen = new Map();
const CACHE_TTL = 24 * 60 * 60 * 1000;

function isNew(guid) {
  if (seen.has(guid)) return false;
  seen.set(guid, Date.now());
  return true;
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of seen) { if (now - v > CACHE_TTL) seen.delete(k); }
}, 60 * 60 * 1000);

// --- RSS ---
async function fetchRSS(source) {
  try {
    const timeout = source.timeout || 15000;
    const res = await axios.get(source.url, {
      timeout,
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/rss+xml,application/xml,text/xml,*/*' },
      responseType: 'text',
    });
    const feed = await rssParser.parseString(res.data);
    return (feed.items || []).map((item) => ({
      id: item.guid || item.link || item.title,
      title: item.title?.trim() || '',
      link: item.link || '',
      summary: (item.contentSnippet || item.summary || '')?.replace(/<[^>]*>/g, '').trim().slice(0, 300) || '',
      pubDate: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
      source: source.name,
      category: source.category,
    })).filter((i) => i.title && i.link && isNew(i.id));
  } catch (err) {
    const reason = err.code === 'ECONNABORTED' ? '超时' : err.code === 'ENOTFOUND' ? 'DNS' : err.message.slice(0, 40);
    console.error(`  [RSS] ${source.name}: ${reason}`);
    return [];
  }
}

// --- JSON API ---
async function fetchJSONAPI(source) {
  try {
    const timeout = source.timeout || 15000;
    const res = await axios.get(source.url, {
      timeout,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    const data = res.data;
    const field = source.field;
    let list = data?.[field] || [];

    // 财联社特殊格式
    if (field === 'roll_data' && data?.data?.roll_data) {
      list = data.data.roll_data;
    }

    return list.slice(0, 15).map((item) => {
      // 网易格式
      if (item.title && (item.url || item.docid)) {
        const link = item.url || `https://c.m.163.com/news/a/${item.docid}.html`;
        return {
          id: item.docid || item.url,
          title: item.title.trim(),
          link,
          summary: (item.digest || '').slice(0, 300),
          pubDate: item.ptime || item.ctime || new Date().toISOString(),
          source: source.name,
          category: source.category,
        };
      }
      // 财联社格式
      if (item.title && item.shareurl) {
        return {
          id: item.id?.toString() || item.shareurl,
          title: item.title.trim(),
          link: item.shareurl,
          summary: (item.brief || item.content || '').replace(/<[^>]*>/g, '').slice(0, 300),
          pubDate: new Date((item.ctime || Date.now()) * 1000).toISOString(),
          source: source.name,
          category: source.category,
        };
      }
      return null;
    }).filter(Boolean).filter((i) => i.title && i.link && isNew(i.id));
  } catch (err) {
    const reason = err.code === 'ECONNABORTED' ? '超时' : err.message.slice(0, 40);
    console.error(`  [API] ${source.name}: ${reason}`);
    return [];
  }
}

// --- 网页抓取 ---
async function fetchScrape(source) {
  try {
    const timeout = source.timeout || 15000;
    const res = await axios.get(source.url, {
      timeout,
      headers: { 'User-Agent': 'Mozilla/5.0' },
      responseType: 'text',
    });
    const $ = cheerio.load(res.data);
    const items = [];
    $(source.selector).each((_i, el) => {
      const a = $(el).find('a').first();
      const title = ($(el).find(source.titleSelector).first().text() || $(el).text()).replace(/\s+/g, ' ').trim();
      let link = a.attr('href') || '';
      if (link && !link.startsWith('http')) {
        const base = new URL(source.url);
        link = link.startsWith('/') ? `${base.origin}${link}` : `${base.origin}/${link}`;
      }
      if (title.length > 5 && title.length < 150 && link) {
        items.push({ id: link, title, link, summary: '', pubDate: new Date().toISOString(), source: source.name, category: source.category });
      }
    });
    return items.slice(0, 10).filter((i) => isNew(i.id));
  } catch (err) {
    console.error(`  [抓取] ${source.name}: ${err.message.slice(0, 40)}`);
    return [];
  }
}

export async function crawlAll() {
  console.log('\n📡 开始多渠道采集新闻...');
  const all = [];

  for (const source of NEWS_SOURCES) {
    console.log(`  ${source.type === 'rss' ? '📰' : source.type === 'api_json' ? '🔗' : '🌐'} ${source.name} (${source.category})`);
    let items;
    if (source.type === 'rss') items = await fetchRSS(source);
    else if (source.type === 'api_json') items = await fetchJSONAPI(source);
    else items = await fetchScrape(source);

    const newCount = items.length;
    console.log(`    → ${newCount} 条`);
    all.push(...items);
  }

  const grouped = {};
  for (const item of all) {
    const cat = item.category;
    if (!grouped[cat]) grouped[cat] = [];
    if (grouped[cat].length < MAX_PER_CATEGORY) grouped[cat].push(item);
  }

  const total = Object.values(grouped).reduce((s, a) => s + a.length, 0);
  console.log(`✅ 采集完成: ${all.length}条 → ${total}条精选 (${Object.keys(grouped).join('/')})\n`);
  return grouped;
}
