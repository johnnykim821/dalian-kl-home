#!/usr/bin/env node
/**
 * 爸爸的 KL 日记 · Telegram 自动同步脚本
 * ============================================================
 * 用法：
 *   1. 首次获取你的 Chat ID（先在 Telegram 给你的机器人发一句“你好”）：
 *        npm run sync:telegram -- --discover
 *   2. 同步新日记与照片（自动压缩图片 + 更新 content/diary.json + 重新 AES 加密）：
 *        npm run sync:telegram
 *   3. 同步并自动提交推送上线（需已配置 git remote）：
 *        npm run sync:telegram -- --publish
 *
 * Telegram 发送小技巧：
 *   - 直接发图+文字：自动生成一篇 KL 日记；多张图一次发送会自动合并到同一篇日记！
 *   - 带标签自动分类：消息里写 #晚霞 #高尔夫 #美食 #家书 会自动归类
 *   - 快速加观影清单：发送 `/movie 电影名 | 悬疑推理 | 推荐理由` 自动写入观影清单
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getProjectRoot, loadEnv } from './lib/env.mjs';

const ROOT = getProjectRoot();
loadEnv(ROOT);

const STATE_DIR = path.join(ROOT, '.state');
const OFFSET_FILE = path.join(STATE_DIR, 'telegram-offset.json');
const DIARY_FILE = path.join(ROOT, 'content', 'diary.json');
const WATCHLIST_FILE = path.join(ROOT, 'content', 'watchlist.json');
const MEDIA_DIR = path.join(ROOT, 'content', 'media');

const args = new Set(process.argv.slice(2));
const DISCOVER_MODE = args.has('--discover');
const PUBLISH_MODE = args.has('--publish');
const DRY_RUN = args.has('--dry-run');

const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const ALLOWED_CHAT_ID = (process.env.TELEGRAM_ALLOWED_CHAT_ID || '').trim();
const OLLAMA_ENRICH = String(process.env.OLLAMA_ENRICH_DIARY || '').toLowerCase() === 'true';
const OLLAMA_BASE_URL = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:14b';

function formatKlDateTime(unixSec) {
  const date = new Date(unixSec * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value || '00';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
    stamp: `${get('year')}${get('month')}${get('day')}-${get('hour')}${get('minute')}`,
  };
}

function inferCategoryAndLocation(text) {
  const lower = text.toLowerCase();
  if (/#高尔夫|golf|bukit\s*jalil|球场|挥杆|推杆/i.test(lower)) {
    return { category: '高尔夫', location: '吉隆坡 · Bukit Jalil 球场' };
  }
  if (/#晚霞|夕阳|日落|sunset|落日|火烧云/i.test(lower)) {
    return { category: '晚霞', location: '吉隆坡 · 晚霞时分' };
  }
  if (/#美食|椰浆饭|kopi|茶室|肉骨茶|榴莲|吃|早餐|晚饭|咖啡/i.test(lower)) {
    return { category: '美食', location: '吉隆坡 · 美食探店' };
  }
  if (/#家书|女儿|老婆|大连|想你们/i.test(lower)) {
    return { category: '家书', location: '吉隆坡 · 写给大连' };
  }
  return { category: '日常', location: '马来西亚 · 吉隆坡' };
}

function extractTags(text, fallbackCategory) {
  const matches = text.match(/#([^\s#]+)/g) || [];
  const clean = matches.map((m) => m.slice(1).trim()).filter(Boolean);
  if (clean.length > 0) return Array.from(new Set(clean)).slice(0, 5);
  return ['KL日常', fallbackCategory];
}

function stripLeadingTags(text) {
  return text.replace(/#[^\s#]+/g, '').trim();
}

function buildDefaultTitle(bodyText, category) {
  const firstLine = bodyText.split(/\n/)[0]?.trim() || '';
  if (firstLine.length >= 6 && firstLine.length <= 32) return firstLine;
  if (firstLine.length > 32) return `${firstLine.slice(0, 28)}…`;
  const defaults = {
    晚霞: '今天的吉隆坡晚霞，顺手拍给家里看看',
    高尔夫: '吉隆坡球场绿意随手拍',
    美食: '吉隆坡今日美食打卡',
    家书: '从吉隆坡寄回大连的小惦记',
    日常: '吉隆坡今日日常片段',
  };
  return defaults[category] || '吉隆坡日常随手拍';
}

async function maybeEnrichWithOllama(rawText, category) {
  if (!OLLAMA_ENRICH || !rawText.trim()) return null;
  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        format: 'json',
        messages: [
          {
            role: 'system',
            content:
              '你是一位帮在吉隆坡工作的爸爸整理家庭日记的助手。根据爸爸发来的原始文字，输出严格 JSON：{"title":"12-24字温暖自然的中文标题","tags":["2到4个简短标签"]}。不要编造事实，保持温暖真诚。',
          },
          {
            role: 'user',
            content: `分类：${category}\n原始记录：${rawText}`,
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const parsed = JSON.parse(data?.message?.content || '{}');
    if (typeof parsed.title === 'string' && parsed.title.trim()) {
      return {
        title: parsed.title.trim(),
        tags: Array.isArray(parsed.tags) ? parsed.tags.map(String).slice(0, 4) : null,
      };
    }
  } catch (err) {
    console.warn(`⚠️  Ollama 标题润色跳过（${err.message}），使用默认标题。`);
  }
  return null;
}

async function tgApi(method, params = {}) {
  const url = new URL(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Telegram API ${method} 失败 (HTTP ${res.status})`);
  const data = await res.json();
  if (!data.ok) throw new Error(`Telegram API 错误: ${data.description || 'unknown'}`);
  return data.result;
}

async function downloadTelegramPhoto(fileId, fileBaseName) {
  const fileInfo = await tgApi('getFile', { file_id: fileId });
  const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${fileInfo.file_path}`;
  const res = await fetch(fileUrl);
  if (!res.ok) throw new Error(`下载照片失败 (HTTP ${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());

  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  const outName = `${fileBaseName}.jpg`;
  const outPath = path.join(MEDIA_DIR, outName);
  fs.writeFileSync(outPath, buf);

  // Optimize image size on macOS so Dalian loads fast without VPN
  if (process.platform === 'darwin') {
    try {
      execFileSync('sips', ['-Z', '1440', '-s', 'format', 'jpeg', '-s', 'formatOptions', '82', outPath], {
        stdio: 'ignore',
      });
    } catch {
      // Keep original downloaded file if sips fails
    }
  }
  return outName;
}

function readOffset() {
  if (!fs.existsSync(OFFSET_FILE)) return 0;
  try {
    return Number(JSON.parse(fs.readFileSync(OFFSET_FILE, 'utf8')).offset || 0);
  } catch {
    return 0;
  }
}

function saveOffset(offset) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(OFFSET_FILE, JSON.stringify({ offset, updatedAt: new Date().toISOString() }, null, 2));
}

function handleMovieCommand(text, dateStr, watchlist) {
  // Format: /movie 片名 | 分类(可选) | 推荐理由(可选)
  const body = text.replace(/^\/movie\s*/i, '').trim();
  if (!body) return false;
  const [rawTitle, rawCat, rawNote] = body.split(/[|｜]/).map((s) => s.trim());
  if (!rawTitle) return false;

  const validCats = [
    '悬疑推理',
    '韩国电影/韩剧',
    '沈腾/国产喜剧',
    '科幻大片',
    'Netflix / Disney+ 精选',
    '纪录片/其他',
  ];
  const category = validCats.includes(rawCat) ? rawCat : '纪录片/其他';

  watchlist.unshift({
    id: `watch-tg-${Date.now()}`,
    title: rawTitle,
    year: Number(dateStr.slice(0, 4)),
    category,
    status: '等放假一起看',
    addedBy: '爸爸',
    addedAt: dateStr,
    note: rawNote || '爸爸通过 Telegram 随手加入家庭观影清单',
  });
  return true;
}

async function main() {
  if (!BOT_TOKEN) {
    console.error('❌ 未配置 TELEGRAM_BOT_TOKEN。请先复制 .env.example 为 .env 并填入 @BotFather 获取的 Token。');
    process.exit(1);
  }

  const lastOffset = DISCOVER_MODE ? 0 : readOffset();
  const updates = await tgApi('getUpdates', {
    offset: lastOffset ? lastOffset + 1 : undefined,
    limit: 50,
    timeout: 5,
  });

  if (DISCOVER_MODE) {
    if (updates.length === 0) {
      console.log('ℹ️  暂未收到任何消息。请先在 Telegram 里打开你的机器人发送一条“你好”，再重新运行本命令。');
      return;
    }
    console.log('🔎 最近收到的会话列表（请把你自己的 chat_id 填入 .env 的 TELEGRAM_ALLOWED_CHAT_ID）：');
    const seen = new Set();
    for (const u of updates) {
      const msg = u.message || u.channel_post;
      if (!msg?.chat) continue;
      const cid = String(msg.chat.id);
      if (seen.has(cid)) continue;
      seen.add(cid);
      console.log(`  - chat_id: ${cid} | 名称: ${msg.chat.first_name || msg.chat.title || '未知'} | 示例消息: ${(msg.text || msg.caption || '[照片]').slice(0, 30)}`);
    }
    return;
  }

  if (!ALLOWED_CHAT_ID) {
    console.error('❌ 为保护家庭隐私，必须配置 TELEGRAM_ALLOWED_CHAT_ID。可先运行 `npm run sync:telegram -- --discover` 获取。');
    process.exit(1);
  }

  if (updates.length === 0) {
    console.log('✅ 没有新的 Telegram 动态。');
    return;
  }

  let maxUpdateId = lastOffset;
  const acceptedMessages = [];
  for (const u of updates) {
    if (u.update_id > maxUpdateId) maxUpdateId = u.update_id;
    const msg = u.message;
    if (!msg) continue;
    if (String(msg.chat?.id) !== ALLOWED_CHAT_ID) {
      console.warn(`🛡️  已忽略非授权 chat_id (${msg.chat?.id}) 的消息。`);
      continue;
    }
    acceptedMessages.push(msg);
  }

  // Group album messages (same media_group_id) into a single diary entry
  const grouped = [];
  const albumMap = new Map();
  for (const msg of acceptedMessages) {
    if (msg.media_group_id) {
      if (!albumMap.has(msg.media_group_id)) {
        const bundle = { messages: [msg], date: msg.date };
        albumMap.set(msg.media_group_id, bundle);
        grouped.push(bundle);
      } else {
        albumMap.get(msg.media_group_id).messages.push(msg);
      }
    } else {
      grouped.push({ messages: [msg], date: msg.date });
    }
  }

  const diary = JSON.parse(fs.readFileSync(DIARY_FILE, 'utf8'));
  const watchlist = JSON.parse(fs.readFileSync(WATCHLIST_FILE, 'utf8'));
  let newDiaryCount = 0;
  let newMovieCount = 0;

  for (const bundle of grouped) {
    const combinedText = bundle.messages
      .map((m) => m.text || m.caption || '')
      .filter(Boolean)
      .join('\n')
      .trim();

    const dt = formatKlDateTime(bundle.date);

    if (/^\/movie\b/i.test(combinedText)) {
      if (handleMovieCommand(combinedText, dt.date, watchlist)) {
        newMovieCount++;
        console.log(`🎬 新增观影清单：${combinedText}`);
      }
      continue;
    }

    const photos = [];
    for (let i = 0; i < bundle.messages.length; i++) {
      const m = bundle.messages[i];
      if (!Array.isArray(m.photo) || m.photo.length === 0) continue;
      const largest = m.photo[m.photo.length - 1];
      if (!DRY_RUN) {
        const mediaName = await downloadTelegramPhoto(
          largest.file_id,
          `tg-${dt.stamp}-${m.message_id}`
        );
        photos.push({
          media: mediaName,
          caption: (m.caption || '').replace(/#[^\s#]+/g, '').trim() || undefined,
        });
      }
    }

    if (!combinedText && photos.length === 0) continue;

    const { category, location } = inferCategoryAndLocation(combinedText);
    const bodyClean = stripLeadingTags(combinedText) || '随手拍下此刻吉隆坡的风景，分享给大连的你们。';
    const tags = extractTags(combinedText, category);
    const enriched = await maybeEnrichWithOllama(bodyClean, category);

    const entry = {
      id: `diary-tg-${dt.stamp}-${bundle.messages[0].message_id}`,
      date: dt.date,
      time: dt.time,
      title: enriched?.title || buildDefaultTitle(bodyClean, category),
      body: bodyClean,
      location,
      category,
      tags: enriched?.tags?.length ? enriched.tags : tags,
      photos,
      pinned: false,
      source: 'telegram',
    };

    diary.unshift(entry);
    newDiaryCount++;
    console.log(`📝 新增 KL 日记：《${entry.title}》（${photos.length} 张照片）`);
  }

  if (DRY_RUN) {
    console.log(`🧪 Dry-run 完成：将新增 ${newDiaryCount} 篇日记、${newMovieCount} 部影片（未写入文件）。`);
    return;
  }

  if (newDiaryCount > 0) {
    fs.writeFileSync(DIARY_FILE, JSON.stringify(diary, null, 2) + '\n', 'utf8');
  }
  if (newMovieCount > 0) {
    fs.writeFileSync(WATCHLIST_FILE, JSON.stringify(watchlist, null, 2) + '\n', 'utf8');
  }

  saveOffset(maxUpdateId);

  if (newDiaryCount > 0 || newMovieCount > 0) {
    console.log('🔐 正在重新加密家庭保险箱...');
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'encrypt-vault.mjs')], {
      stdio: 'inherit',
    });

    if (PUBLISH_MODE) {
      console.log('🚀 正在推送加密更新到远程仓库...');
      execFileSync('git', ['add', 'content', 'public/vault'], { cwd: ROOT, stdio: 'inherit' });
      execFileSync(
        'git',
        ['commit', '-m', `chore(family): sync ${newDiaryCount} diary & ${newMovieCount} watchlist from Telegram`],
        { cwd: ROOT, stdio: 'inherit' }
      );
      execFileSync('git', ['push'], { cwd: ROOT, stdio: 'inherit' });
    }
  } else {
    console.log('✅ 没有可写入的日记或片单更新。');
  }
}

main().catch((err) => {
  console.error(`❌ Telegram 同步失败: ${err.message}`);
  process.exit(1);
});
