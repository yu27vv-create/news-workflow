import 'dotenv/config';
import cron from 'node-cron';
import express from 'express';
import { crawlAll } from './crawler.js';
import { synthesizeReport } from './synthesizer.js';
import { sendDigest } from './mailer.js';
import { generateArticle } from './generator.js';
import { DIGEST_SCHEDULES } from './config.js';

// --- Digest Job (升级版: 采集 → AI合成 → 配图数据 → 邮件) ---
async function runDigest(label) {
  console.log(`\n⏰ [${label}] 开始执行新闻摘要任务...`);
  try {
    // 第一步：采集原始新闻
    console.log('📡 第一步: 采集新闻...');
    const grouped = await crawlAll();

    // 第二步：AI 合成深度报告（多源验证 + 关键数据提取）
    console.log('🧠 第二步: AI合成深度报告...');
    const report = await synthesizeReport(grouped);

    // 第三步：发送带配图和数据图表的邮件
    console.log('📧 第三步: 发送邮件...');
    await sendDigest(report, label);

    console.log(`✅ [${label}] 任务完成`);
  } catch (err) {
    console.error(`❌ [${label}] 任务失败:`, err.message);
  }
}

// --- Scheduler ---
console.log('📰 NewsFlow 公众号内容工作流启动');
console.log('='.repeat(50));

for (const schedule of DIGEST_SCHEDULES) {
  cron.schedule(schedule.cron, () => runDigest(schedule.label), {
    timezone: 'Asia/Shanghai',
  });
  console.log(`⏱  已注册: ${schedule.label} (cron: ${schedule.cron} 北京时间)`);
}

// 启动时立即执行一次（方便测试）
const args = process.argv.slice(2);
if (args.includes('--now')) {
  runDigest('即时测试');
}

// --- Web Server (文章生成器) ---
const app = express();
app.use(express.json());
app.use(express.static('public'));

// API: 生成文章（支持多URL）
app.post('/api/generate', async (req, res) => {
  try {
    const { topic, urls, style, context } = req.body;
    if (!topic) return res.status(400).json({ error: '请输入文章主题' });

    const urlList = urls || (req.body.url ? [req.body.url] : []);

    const article = await generateArticle({
      topic,
      urls: urlList,
      style: style || 'professional',
      context: context || undefined,
    });

    res.json(article);
  } catch (err) {
    console.error('文章生成失败:', err);
    res.status(500).json({ error: err.message });
  }
});

// API: 手动触发摘要
app.post('/api/digest', async (_req, res) => {
  res.json({ message: '摘要任务已触发，请查看邮箱或控制台输出' });
  runDigest('手动触发');
});

// API: 健康检查
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, nextRuns: DIGEST_SCHEDULES.map((s) => s.label) });
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  console.log(`\n🌐 文章生成器 → http://localhost:${PORT}`);
  console.log('='.repeat(50));
  console.log('使用说明:');
  console.log('  1. 新闻摘要将在 12:00 和 20:00 自动推送');
  console.log('  2. 打开 http://localhost:3002 使用文章生成器');
  console.log('  3. npm run digest --now  手动触发摘要（测试用）');
  console.log('  4. 编辑 .env 配置邮箱后即可接收邮件推送\n');
});
