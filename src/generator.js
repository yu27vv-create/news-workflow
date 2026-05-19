import OpenAI from 'openai';
import axios from 'axios';
import * as cheerio from 'cheerio';

let client = null;
function getClient() {
  if (!client) client = new OpenAI({ apiKey: process.env.DEEPSEEK_API_KEY, baseURL: 'https://api.deepseek.com' });
  return client;
}

// 抓取单篇文章内容
async function fetchArticle(url) {
  try {
    const res = await axios.get(url, {
      timeout: 15000,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Accept': 'text/html,*/*' },
      responseType: 'text',
    });
    const $ = cheerio.load(res.data);
    $('script, style, nav, header, footer, .ad, .comment, .sidebar, .related').remove();
    const selectors = ['article', '.article-content', '.article-body', '.post-content', '.content', '.news-content', '.detail-content', '#article', '.entry-content', 'main', 'body'];
    let text = '';
    for (const sel of selectors) {
      const el = $(sel);
      if (el.length && el.text().trim().length > 200) { text = el.text().trim(); break; }
    }
    return { url, text: text.replace(/\s+/g, ' ').slice(0, 6000), site: new URL(url).hostname };
  } catch (err) {
    return { url, text: '', site: new URL(url).hostname, error: err.message };
  }
}

// 搜索配图
async function searchImages(query, count = 4) {
  try {
    const { data } = await axios.get('https://unsplash.com/napi/search/photos', { params: { query, per_page: count, orientation: 'landscape' }, headers: { 'Accept-Version': 'v1' }, timeout: 8000 });
    return (data.photos?.results || []).map((p) => ({ url: p.urls?.regular || p.urls?.small, alt: p.alt_description || query, credit: `${p.user?.name} / Unsplash` }));
  } catch { return []; }
}

// 生成图表
function makeChart(chart) {
  if (!chart?.labels?.length) return null;
  try {
    const config = { type: chart.type || 'bar', data: { labels: chart.labels, datasets: [{ label: chart.labelName || '', data: chart.values, backgroundColor: ['#2f9e44','#1971c2','#f08c00','#7c3aed','#e03131','#0c8599'], borderRadius: 4 }] }, options: { plugins: { title: { display: true, text: chart.description || '', font: { size: 14 } }, legend: { display: false } }, scales: chart.type !== 'pie' ? { y: { grid: { color: '#e9ecef' } }, x: { grid: { display: false } } } : undefined } };
    return `https://quickchart.io/chart?${new URLSearchParams({ c: JSON.stringify(config), w: '560', h: '280', devicePixelRatio: '2' })}`;
  } catch { return null; }
}

// === 主函数：多源文章生成 ===
export async function generateArticle({ topic, urls = [], style = 'professional', context = '' }) {
  const ai = getClient();
  console.log(`\n📝 生成文章: ${topic}`);

  // 1. 抓取所有URL
  const sources = [];
  if (urls.length > 0) {
    console.log(`  抓取 ${urls.length} 个来源...`);
    const results = await Promise.all(urls.map(fetchArticle));
    for (const r of results) {
      if (r.text) {
        sources.push(r);
        console.log(`    ✓ ${r.site}: ${r.text.length} 字`);
      } else {
        console.log(`    ✗ ${r.site}: ${r.error || '空'}`);
      }
    }
  }

  // 2. 构建来源文本
  const sourcesText = sources.map((s, i) => `\n【来源${i + 1}：${s.site}】\n${s.text.slice(0, 4000)}`).join('\n');

  // 3. AI生成
  const styleGuide = {
    professional: '专业深度风格：逻辑严密，数据支撑，观点鲜明',
    casual: '通俗易懂风格：语言生动，善用比喻',
    news: '快讯风格：简洁有力，重点突出',
    in_depth: '深度解读：背景分析+多方观点+趋势判断，2500字以上',
  };

  const system = `你是资深公众号主编。根据提供的新闻素材（可能来自多个来源），撰写一篇高质量公众号文章。

风格：${styleGuide[style] || styleGuide.professional}

要求：
1. 标题有吸引力但不标题党，20字以内
2. 开头200字快速切入主题
3. 正文结构清晰：背景→核心事实→数据支撑→影响分析→趋势判断
4. 必须引用具体数据（数字/百分比/金额），不可模糊
5. 全文 1500-2500 字
6. 文末必须列出"参考来源"，包含每个来源的网站名和完整URL

输出JSON（纯JSON，不要markdown标记）：
{
  "title": "标题",
  "body": "正文（用\\n\\n分隔段落）",
  "image_queries": ["配图关键词1", "配图关键词2"],
  "chart": {"description": "图名","type": "bar","labels": [],"values": [], "labelName": ""},
  "sources": [{"name": "来源网站名", "url": "https://..."}],
  "viewpoint": "核心观点"
}`;

  const userMsg = `主题：${topic}
${context ? `补充说明：${context}` : ''}
${sourcesText ? `\n以下是从多个新闻来源抓取的原文：${sourcesText}\n请综合这些素材撰写文章，并在文末列出所有参考来源。` : '\n请根据你的知识撰写文章，数据需标注来源。'}`;

  const completion = await ai.chat.completions.create({
    model: 'deepseek-chat', max_tokens: 4000, temperature: 0.7,
    messages: [{ role: 'system', content: system }, { role: 'user', content: userMsg }],
  });

  const raw = completion.choices[0].message.content;
  let result;
  try { result = JSON.parse(raw); } catch { const m = raw.match(/\{[\s\S]*\}/); result = m ? JSON.parse(m[0]) : { title: '', body: raw, sources: [], image_queries: [], chart: null, viewpoint: '' }; }

  console.log(`✅ ${result.title}`);

  // 4. 搜图
  const queries = result.image_queries || [topic];
  const images = [];
  for (const q of queries.slice(0, 3)) { images.push(...await searchImages(q)); }

  // 5. 生成图表
  const chartUrl = makeChart(result.chart);

  return { ...result, images: images.slice(0, 6), chartUrl, generatedAt: new Date().toISOString() };
}
