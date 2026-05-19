// 新闻源 - 多渠道整合，以直接RSS为主，API/抓取为辅
export const NEWS_SOURCES = [
  // === 科技 ===
  { name: '36氪', url: 'https://36kr.com/feed', category: '科技', type: 'rss' },
  { name: 'InfoQ中文', url: 'https://www.infoq.cn/feed', category: '科技', type: 'rss' },
  { name: '少数派', url: 'https://sspai.com/feed', category: '科技', type: 'rss' },
  // 网易科技 - JSON API
  {
    name: '网易科技', url: 'https://c.m.163.com/nc/article/headline/T1348649580692/0-20.html',
    category: '科技', type: 'api_json', field: 'T1348649580692',
  },
  // 新浪科技 - RSS
  { name: '新浪科技', url: 'https://tech.sina.com.cn/feed/', category: '科技', type: 'rss', timeout: 20000 },

  // === AI ===
  { name: '量子位', url: 'https://www.qbitai.com/feed', category: 'AI', type: 'rss' },

  // === 财经 ===
  // 东方财富 - RSS
  { name: '东方财富', url: 'https://rss.10jqka.com.cn/finance', category: '财经', type: 'rss', timeout: 25000 },
  // 网易财经 - JSON API
  {
    name: '网易财经', url: 'https://c.m.163.com/nc/article/headline/T1348648756099/0-20.html',
    category: '财经', type: 'api_json', field: 'T1348648756099',
  },
  // 财联社 - JSON API
  {
    name: '财联社电报', url: 'https://www.cls.cn/api/sw?app=CailianpressWeb&os=web&sv=8.4.6',
    category: '财经', type: 'api_json', field: 'roll_data',
  },
  // 新浪财经 - RSS
  { name: '新浪财经', url: 'https://finance.sina.com.cn/feed/', category: '财经', type: 'rss', timeout: 25000 },

  // === 时政 ===
  // 网易新闻 - JSON API
  {
    name: '网易新闻', url: 'https://c.m.163.com/nc/article/headline/T1348647853363/0-20.html',
    category: '时政', type: 'api_json', field: 'T1348647853363',
  },
  // 新浪新闻 - RSS
  { name: '新浪新闻', url: 'https://news.sina.com.cn/feed/', category: '时政', type: 'rss', timeout: 25000 },
  // 环球网 - RSS
  { name: '环球网', url: 'https://www.huanqiu.com/rss', category: '时政', type: 'rss', timeout: 25000 },
];

export const DIGEST_SCHEDULES = [
  { cron: '0 12 * * *', label: '午间推送' },
  { cron: '0 20 * * *', label: '晚间推送' },
];

export const MAX_PER_CATEGORY = 8;
