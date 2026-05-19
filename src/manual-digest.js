import 'dotenv/config';
import { crawlAll } from './crawler.js';
import { synthesizeReport } from './synthesizer.js';
import { sendDigest } from './mailer.js';

const label = '手动测试';
console.log('📰 手动触发完整管道...\n');

console.log('📡 Step 1/3: 采集新闻...');
const grouped = await crawlAll();

console.log('🧠 Step 2/3: AI合成深度报告...');
const report = await synthesizeReport(grouped);

console.log('📧 Step 3/3: 发送邮件...');
await sendDigest(report, label);

console.log('✅ 完成');
process.exit(0);
