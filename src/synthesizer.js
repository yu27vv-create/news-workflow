import OpenAI from 'openai';
import axios from 'axios';

let client = null;
function getClient() {
  if (!client) {
    client = new OpenAI({ apiKey: process.env.DEEPSEEK_API_KEY, baseURL: 'https://api.deepseek.com' });
  }
  return client;
}

// 搜索更专业的图片（加大分辨率）
async function searchImages(query, count = 3) {
  try {
    const { data } = await axios.get('https://unsplash.com/napi/search/photos', {
      params: { query, per_page: count, orientation: 'landscape' },
      headers: { 'Accept-Version': 'v1' },
      timeout: 8000,
    });
    return (data.photos?.results || []).map((p) => ({
      url: p.urls?.regular || p.urls?.small,
      thumb: p.urls?.small,
      alt: p.alt_description || query,
      credit: `${p.user?.name} / Unsplash`,
      download: p.links?.download,
    }));
  } catch {
    return [];
  }
}

// 专业风格图表
function makeChartUrl(description, type, labels, values, labelName) {
  try {
    const colorScheme = {
      bar: ['#2f9e44', '#1971c2', '#f08c00', '#7c3aed', '#e03131', '#0c8599'],
      line: ['#1971c2'],
      pie: ['#2f9e44', '#f08c00', '#e03131', '#1971c2', '#7c3aed', '#0c8599'],
      doughnut: ['#2f9e44', '#f08c00', '#e03131', '#1971c2', '#7c3aed', '#0c8599'],
    };
    const config = {
      type: type || 'bar',
      data: {
        labels,
        datasets: [{
          label: labelName || '',
          data: values,
          backgroundColor: colorScheme[type] || colorScheme.bar,
          borderColor: colorScheme[type] || colorScheme.bar,
          borderWidth: 1,
          borderRadius: 4,
        }],
      },
      options: {
        plugins: {
          title: { display: true, text: description || '', font: { size: 16, family: 'Noto Sans SC' }, padding: 16 },
          legend: { display: false },
        },
        scales: type !== 'pie' && type !== 'doughnut' ? {
          y: { beginAtZero: false, grid: { color: '#e9ecef' } },
          x: { grid: { display: false } },
        } : undefined,
      },
    };
    const params = new URLSearchParams({ c: JSON.stringify(config), w: '560', h: '300', devicePixelRatio: '2' });
    return `https://quickchart.io/chart?${params.toString()}`;
  } catch {
    return null;
  }
}

export async function synthesizeReport(groupedNews) {
  const ai = getClient();
  const result = {};
  let topicIndex = 0;

  for (const [category, items] of Object.entries(groupedNews)) {
    if (items.length === 0) continue;
    console.log(`  🧠 AI合成: ${category} (${items.length}条)`);

    // 构建AI输入：把标题、来源、链接、摘要都喂给AI
    const newsText = items.map((item, i) =>
      `${i + 1}. [${item.source}] ${item.title}\n   链接: ${item.link}\n   摘要: ${item.summary?.slice(0, 200) || '无'}`
    ).join('\n\n');

    const prompt = `你是资深新闻主编。根据以下${category}领域今日报道，输出深度合成报告。

要求：
1. 筛选出 3 个最重要新闻主题（真正重要，不要凑数）
2. 每个主题：综合多来源写 200-250 字精炼摘要（包含背景+核心事实+影响）
3. 提取 2-4 个关键数据点（数字必须来自原文），标注具体来源
4. 列出该主题的原文链接（2-3个不同来源）
5. 如果多源报道有差异，标注出来
6. 为每个主题推荐 1 个 Unsplash 配图搜索关键词（英文）
7. 如果适合做数据可视化，描述图表（类型+数据）

新闻素材：
${newsText}

严格按JSON输出（不能有markdown标记）：
{
  "topics": [
    {
      "title": "主题（15字以内）",
      "summary": "200-250字深度摘要",
      "key_data": ["数据1 (来源: XXX)"],
      "source_links": [{"name": "来源名", "url": "https://..."}],
      "source_check": "交叉验证说明",
      "confidence": "高/中/低",
      "image_query": "英文关键词",
      "chart": {"description": "图名", "type": "bar/line/pie", "labels": [], "values": [], "labelName": "数据"}
    }
  ],
  "overall": "一句话概括"
}`;

    try {
      const completion = await ai.chat.completions.create({
        model: 'deepseek-chat',
        max_tokens: 3500,
        temperature: 0.5,
        messages: [{ role: 'user', content: prompt }],
      });

      const raw = completion.choices[0].message.content;
      let parsed = {};
      try { parsed = JSON.parse(raw); } catch {
        const m = raw.match(/\{[\s\S]*\}/);
        parsed = m ? JSON.parse(m[0]) : { topics: [], overall: '' };
      }

      // 为每个主题：搜图 + 生成图表 + 分配序号
      for (const topic of (parsed.topics || [])) {
        topicIndex++;
        topic.number = topicIndex;
        topic.images = await searchImages(topic.image_query || topic.title, 3);
        if (topic.chart?.labels?.length && topic.chart?.values?.length) {
          topic.chart_url = makeChartUrl(
            topic.chart.description, topic.chart.type,
            topic.chart.labels, topic.chart.values, topic.chart.labelName
          );
        }
      }

      result[category] = parsed;
      console.log(`    → ${parsed.topics?.length || 0} 个主题${parsed.overall ? ': ' + parsed.overall : ''}`);
    } catch (err) {
      console.error(`  ❌ ${category}: ${err.message}`);
      result[category] = { topics: [], overall: '' };
    }
  }
  return result;
}
