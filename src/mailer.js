import nodemailer from 'nodemailer';

let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass || user.includes('你的QQ号')) return null;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.qq.com',
    port: parseInt(process.env.SMTP_PORT || '465'),
    secure: true,
    auth: { user, pass },
  });
  return transporter;
}

const M = {
  '财经': { emoji: '💰', color: '#c92a2a', bg: '#fff5f5', tag: '金融经济' },
  '时政': { emoji: '🏛️', color: '#1864ab', bg: '#f5f9ff', tag: '政策时事' },
  '科技': { emoji: '🔬', color: '#2b8a3e', bg: '#f5fff7', tag: '科技前沿' },
  'AI':   { emoji: '🤖', color: '#6d28d9', bg: '#faf5ff', tag: '人工智能' },
};

function badge(text, bg = '#e9ecef', color = '#495057') {
  return `<span style="display:inline-block;padding:3px 10px;border-radius:6px;font-size:11px;font-weight:700;background:${bg};color:${color};letter-spacing:.3px;">${text}</span>`;
}

// 单个主题卡片
function topicCard(t, meta) {
  const imgs = (t.images || []).map((img) => `
    <td style="width:33%;padding:4px;vertical-align:top;">
      <img src="${img.url}" alt="${img.alt || ''}" style="width:100%;border-radius:8px;display:block;aspect-ratio:16/10;object-fit:cover;" />
      <p style="margin:3px 0 0;font-size:9px;color:#adb5bd;text-align:center;">${img.credit || ''}</p>
    </td>
  `).join('');

  const dataEls = (t.key_data || []).map((d) => `
    <span style="display:inline-block;margin:2px 6px 2px 0;padding:4px 10px;background:#fff;border:1px solid #e9ecef;border-radius:8px;font-size:12px;color:#212529;">
      <span style="font-weight:700;color:${meta.color};">●</span> ${d}
    </span>
  `).join('');

  const links = (t.source_links || []).map((l) => `
    <a href="${l.url}" style="display:inline-block;margin:2px 8px 2px 0;font-size:11px;color:#4dabf7;text-decoration:none;border-bottom:1px dotted #4dabf7;">📎 ${l.name}</a>
  `).join('');

  const chartHTML = t.chart_url ? `
    <div style="text-align:center;margin:16px 0;padding:12px;background:#fff;border:1px solid #e9ecef;border-radius:12px;">
      <p style="font-size:11px;color:#868e96;margin:0 0 8px;">📊 ${t.chart?.description || '数据图表'}</p>
      <img src="${t.chart_url}" alt="图表" style="max-width:100%;border-radius:6px;" />
    </div>
  ` : '';

  const checkHTML = t.source_check ? `
    <div style="background:${meta.bg};padding:8px 14px;border-radius:8px;font-size:12px;color:#495057;margin:10px 0;border-left:3px solid ${meta.color};">
      <strong>🔍 交叉验证</strong> ${t.source_check}
    </div>
  ` : '';

  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:14px;margin-bottom:20px;border:1px solid #e9ecef;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
      <!-- 标题行 -->
      <tr>
        <td style="padding:16px 20px 0;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="vertical-align:middle;">
                <span style="display:inline-block;width:28px;height:28px;background:${meta.color};color:#fff;border-radius:8px;text-align:center;line-height:28px;font-size:14px;font-weight:800;margin-right:8px;">${t.number}</span>
                <span style="font-size:18px;font-weight:800;color:#212529;vertical-align:middle;">${t.title}</span>
              </td>
              <td align="right" style="vertical-align:middle;">
                ${badge(meta.tag, meta.bg, meta.color)}
                ${badge('可信度:' + (t.confidence || '中'), t.confidence === '高' ? '#d3f9d8' : '#fff3bf', t.confidence === '高' ? '#2b8a3e' : '#e67700')}
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- 摘要 -->
      <tr><td style="padding:12px 20px;font-size:14px;color:#343a40;line-height:1.9;">${t.summary}</td></tr>

      <!-- 关键数据 -->
      ${dataEls ? `<tr><td style="padding:8px 20px;">${dataEls}</td></tr>` : ''}

      <!-- 交叉验证 -->
      ${checkHTML ? `<tr><td style="padding:0 20px;">${checkHTML}</td></tr>` : ''}

      <!-- 原文链接 -->
      ${links ? `<tr><td style="padding:8px 20px;font-size:11px;color:#868e96;">📰 原文链接：${links}</td></tr>` : ''}

      <!-- 数据图表 -->
      ${chartHTML ? `<tr><td style="padding:0 20px;">${chartHTML}</td></tr>` : ''}

      <!-- 配图 -->
      ${imgs ? `<tr><td style="padding:8px 16px 16px;"><table width="100%" cellpadding="0" cellspacing="0"><tr>${imgs}</tr></table></td></tr>` : ''}
    </table>
  `;
}

function buildEmail(report, label) {
  const now = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' });

  let body = '';
  let totalTopics = 0;

  for (const [cat, data] of Object.entries(report)) {
    const meta = M[cat] || { emoji: '📌', color: '#495057', tag: cat };
    const topics = data.topics || [];
    if (topics.length === 0) continue;
    totalTopics += topics.length;

    body += `
    <!-- 分类头 -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;">
      <tr>
        <td style="padding:10px 16px;background:${meta.color};border-radius:10px 10px 0 0;">
          <span style="font-size:17px;color:#fff;font-weight:700;">${meta.emoji} ${cat}</span>
          <span style="font-size:12px;color:rgba(255,255,255,0.8);margin-left:8px;">${data.overall || ''}</span>
          <span style="float:right;font-size:12px;color:rgba(255,255,255,0.7);">${topics.length}个主题</span>
        </td>
      </tr>
      <tr><td style="background:#f8f9fa;padding:12px 0;border-radius:0 0 10px 10px;border:1px solid #e9ecef;border-top:none;">
        ${topics.map((t) => topicCard(t, meta)).join('')}
      </td></tr>
    </table>`;
  }

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f1f3f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif;">
<div style="max-width:640px;margin:0 auto;padding:20px 10px;">

  <!-- 头部 -->
  <div style="text-align:center;padding:36px 16px 28px;background:linear-gradient(160deg,#0f172a 0%,#1e293b 60%,#334155 100%);border-radius:18px;margin-bottom:24px;">
    <h1 style="margin:0;font-size:28px;font-weight:900;color:#fff;letter-spacing:3px;">新 闻 深 度 摘 要</h1>
    <p style="margin:10px 0 0;color:#94a3b8;font-size:14px;">NewsFlow · ${label} · ${now}</p>
    <p style="margin:6px 0 0;color:#64748b;font-size:12px;">AI 多源合成 · 交叉验证 · 共 ${totalTopics} 个精选主题</p>
  </div>

  ${body}

  <!-- 尾部 -->
  <div style="text-align:center;padding:20px;margin-top:16px;border-top:2px solid #e9ecef;">
    <p style="margin:0;font-size:11px;color:#adb5bd;">由 NewsFlow 自动生成 · 每日 12:00 / 20:00 推送</p>
    <p style="margin:4px 0 0;font-size:11px;color:#ced4da;">
      前往 <a href="http://localhost:3002" style="color:#4dabf7;">文章生成器</a> 将任意主题转为公众号文章
    </p>
  </div>

</div>
</body>
</html>`;
}

// 根据报告内容生成简洁邮件标题（≤20字）
function buildSubject(report) {
  const topTitles = [];
  for (const data of Object.values(report)) {
    for (const t of (data.topics || [])) {
      if (t.confidence === '高') topTitles.unshift(t.title);
      else topTitles.push(t.title);
    }
  }
  // 取前2个主题关键词拼标题
  const keywords = topTitles.slice(0, 2).map((t) => t.replace(/[：:：].*$/, '').slice(0, 8)).join('·');
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${mm}/${dd} ${keywords || '今日要闻'}`.slice(0, 20);
}

export async function sendDigest(report, label) {
  const transport = getTransporter();
  const total = Object.values(report).reduce((s, d) => s + (d.topics?.length || 0), 0);

  if (!transport) {
    console.log(`\n📋 未配置SMTP，${total}个主题已生成\n`);
    printConsole(report, label);
    return false;
  }

  const html = buildEmail(report, label);
  const subject = buildSubject(report);

  try {
    await transport.sendMail({
      from: process.env.SMTP_USER,
      to: process.env.RECEIVE_EMAIL,
      subject,
      html,
    });
    console.log(`✅ 邮件已发送 → ${process.env.RECEIVE_EMAIL} (${total}个主题)`);
    return true;
  } catch (err) {
    console.error('❌ 发送失败:', err.message);
    printConsole(report, label);
    return false;
  }
}

function printConsole(report, label) {
  console.log(`\n${'='.repeat(60)}\n  📬 ${label}\n${'='.repeat(60)}`);
  for (const [cat, data] of Object.entries(report)) {
    console.log(`\n【${cat}】`);
    for (const t of (data.topics || [])) {
      console.log(`\n  #${t.number} ${t.title}`);
      console.log(`  ${t.summary?.slice(0, 120)}...`);
      if (t.source_links?.length) console.log(`  链接: ${t.source_links.map(l=>l.name).join(', ')}`);
    }
  }
  console.log(`\n${'='.repeat(60)}\n`);
}
