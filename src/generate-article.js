import 'dotenv/config';
import { generateArticle } from './generator.js';

const topic = process.argv[2];
const url = process.argv[3];
const style = process.argv[4] || 'professional';

if (!topic) {
  console.log('用法: npm run generate -- "文章主题" [新闻URL] [风格]');
  console.log('风格选项: professional | casual | news | in_depth');
  process.exit(1);
}

const result = await generateArticle({ topic, url, style });

console.log('\n' + '='.repeat(60));
console.log(`📝 ${result.title}`);
console.log('='.repeat(60));
console.log('\n' + result.body);
console.log('\n---');
console.log('🏷️  推荐搜索图片:');
result.image_queries?.forEach((q, i) => console.log(`  ${i + 1}. ${q}`));
if (result.images?.length) {
  console.log('\n🖼️  找到的配图:');
  result.images.forEach((img, i) => console.log(`  ${i + 1}. ${img.url}`));
}
if (result.chartUrl) {
  console.log(`\n📊 数据图表: ${result.chartUrl}`);
}
console.log(`\n📌 核心观点: ${result.viewpoint}`);
console.log(`📎 来源: ${result.sources?.join(', ')}`);
