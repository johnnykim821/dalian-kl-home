#!/usr/bin/env node
/**
 * 高二 → 高三「高考与专业探索」本地 Ollama 内容生成脚本
 * ============================================================
 * 用法：
 *   1. 新增一张大学专业科普卡片：
 *        npm run study:generate -- major "建筑学"
 *   2. 新增一篇高二/高考进阶英文精读卡片（含译文 + 5个核心词汇 + 读后思考）：
 *        npm run study:generate -- reading "人工智能如何帮助海洋生态保护"
 *   3. 起草一封爸爸给女儿的每周鼓励寄语：
 *        npm run study:generate -- letter "这周月考刚结束，鼓励她放平心态"
 *
 * 生成后自动写入 content/study.json 并重新运行 AES-256-GCM 加密。
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getProjectRoot, loadEnv } from './lib/env.mjs';

const ROOT = getProjectRoot();
loadEnv(ROOT);

const STUDY_FILE = path.join(ROOT, 'content', 'study.json');
const OLLAMA_BASE_URL = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:14b';

function todayStr() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

async function askOllamaJson(systemPrompt, userPrompt) {
  let res;
  try {
    res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        format: 'json',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
  } catch (err) {
    throw new Error(
      `无法连接本地 Ollama (${OLLAMA_BASE_URL})，请确认已启动 Ollama 且拉取了模型 ${OLLAMA_MODEL}。（原始错误：${err.message}）`
    );
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Ollama 返回错误 (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }

  const data = await res.json();
  const content = data?.message?.content;
  if (!content) throw new Error('Ollama 未返回有效内容');
  return JSON.parse(content);
}

async function generateMajor(topic) {
  const system = `你是一位温暖、见识广博的大学规划顾问，协助一位常驻马来西亚吉隆坡的爸爸，为正在大连读高二（2028年高考）的女儿制作通俗、客观、不贩卖焦虑的大学专业科普卡片。
必须返回严格 JSON，包含以下字段：
{
  "name": "专业中文名",
  "englishName": "English Major Name",
  "field": "学科门类 / 方向标签（如：工学 / 交叉学科）",
  "heatTag": "4-8字精炼亮点标签",
  "summary": "40-65字通俗一句话看懂这个专业",
  "whatYouLearn": ["核心课程方向1", "核心课程方向2", "核心课程方向3"],
  "bestFor": ["适合的性格或兴趣特质1", "适合的性格或兴趣特质2"],
  "subjectLink": "与高中选科和学科能力的关联说明（40字左右）",
  "careerPaths": ["毕业去向1", "毕业去向2", "毕业去向3"],
  "topUniversities": ["国内代表优势高校1", "高校2", "高校3", "高校4", "高校5"],
  "dadTip": "以爸爸口吻写的60字左右温暖实用建议"
}`;

  const result = await askOllamaJson(system, `请为高二女生生成「${topic}」专业的科普卡片。`);
  const slug = `major-${Date.now()}`;
  return {
    id: slug,
    name: result.name || topic,
    englishName: result.englishName || topic,
    field: result.field || '综合学科',
    heatTag: result.heatTag || '值得探索',
    summary: result.summary || '',
    whatYouLearn: Array.isArray(result.whatYouLearn) ? result.whatYouLearn : [],
    bestFor: Array.isArray(result.bestFor) ? result.bestFor : [],
    subjectLink: result.subjectLink || '',
    careerPaths: Array.isArray(result.careerPaths) ? result.careerPaths : [],
    topUniversities: Array.isArray(result.topUniversities) ? result.topUniversities : [],
    dadTip: result.dadTip || '',
  };
}

async function generateReading(topic) {
  const system = `你是一位优秀的高中英语名师，协助爸爸为高二女儿（2028年高考）定制一篇 200-240 词的高品质外刊风英文精读短文，难度对标高考拔高/CET-4。
必须返回严格 JSON，包含以下字段：
{
  "title": "地道吸引人的英文标题",
  "chineseTitle": "对应中文标题",
  "topic": "主题分类 · 外刊精读",
  "difficulty": "高二进阶 · 高考阅读标准",
  "readMinutes": 4,
  "englishParagraphs": ["英文第1段", "英文第2段", "英文第3段"],
  "chineseParagraphs": ["对应中文第1段", "对应中文第2段", "对应中文第3段"],
  "vocab": [
    {"word": "高频词1", "phonetic": "/音标/", "meaning": "词性. 中文释义", "example": "地道英文例句"}
  ],
  "questions": [
    {"prompt": "1个英文理解或高考写作迁移问题", "hint": "中文参考思路或高分例句"}
  ]
}
注意：vocab 提供 5 个词，questions 提供 2 题，englishParagraphs 和 chineseParagraphs 长度保持一致。`;

  const result = await askOllamaJson(system, `请围绕主题「${topic}」创作一篇英文精读材料。`);
  return {
    id: `reading-${Date.now()}`,
    title: result.title || topic,
    chineseTitle: result.chineseTitle || topic,
    topic: result.topic || '外刊精读',
    difficulty: result.difficulty || '高二进阶',
    readMinutes: Number(result.readMinutes) || 4,
    publishedAt: todayStr(),
    sourceNote: `爸爸使用本地 Ollama (${OLLAMA_MODEL}) 定制整理`,
    englishParagraphs: Array.isArray(result.englishParagraphs) ? result.englishParagraphs : [],
    chineseParagraphs: Array.isArray(result.chineseParagraphs) ? result.chineseParagraphs : [],
    vocab: Array.isArray(result.vocab) ? result.vocab : [],
    questions: Array.isArray(result.questions) ? result.questions : [],
  };
}

async function generateLetter(topic) {
  const system = `你协助一位常驻马来西亚吉隆坡的爸爸，给远在大连读高二的女儿写一封温暖、真诚、不施压、带一点生活烟火气的每周短寄语（2段，共150-220字）。
必须返回严格 JSON：
{
  "weekLabel": "高二 · 本周寄语",
  "title": "10-20字温暖小标题",
  "content": "两段正文，用 \\n\\n 分隔",
  "signOff": "爱你的爸爸 · 写于吉隆坡"
}`;

  const result = await askOllamaJson(system, `本周想对女儿说的话/背景：${topic}`);
  return {
    id: `letter-${Date.now()}`,
    date: todayStr(),
    weekLabel: result.weekLabel || '高二 · 每周寄语',
    title: result.title || '给大连小棉袄的一封短笺',
    content: result.content || '',
    signOff: result.signOff || '爱你的爸爸 · 写于吉隆坡',
  };
}

async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  const topic = rest.join(' ').trim();

  if (!mode || !topic || !['major', 'reading', 'letter'].includes(mode)) {
    console.log(`用法：
  npm run study:generate -- major "专业名称"
  npm run study:generate -- reading "英文阅读主题"
  npm run study:generate -- letter "本周鼓励背景"
当前配置：OLLAMA_BASE_URL=${OLLAMA_BASE_URL} | OLLAMA_MODEL=${OLLAMA_MODEL}`);
    process.exit(1);
  }

  console.log(`🤖 正在调用本地 Ollama (${OLLAMA_MODEL}) 生成 [${mode}]：${topic}...`);
  const study = JSON.parse(fs.readFileSync(STUDY_FILE, 'utf8'));

  if (mode === 'major') {
    const item = await generateMajor(topic);
    study.majors.unshift(item);
    console.log(`🎓 已新增专业卡片：《${item.name}》`);
  } else if (mode === 'reading') {
    const item = await generateReading(topic);
    study.readings.unshift(item);
    console.log(`📖 已新增英文精读：《${item.title}》`);
  } else if (mode === 'letter') {
    const item = await generateLetter(topic);
    study.weeklyLetters.unshift(item);
    console.log(`💌 已新增爸爸寄语：《${item.title}》（建议打开 content/study.json 微调几句你的口头禅！）`);
  }

  fs.writeFileSync(STUDY_FILE, JSON.stringify(study, null, 2) + '\n', 'utf8');

  console.log('🔐 正在重新加密家庭保险箱...');
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'encrypt-vault.mjs')], {
    stdio: 'inherit',
  });
}

main().catch((err) => {
  console.error(`❌ 生成失败: ${err.message}`);
  process.exit(1);
});
