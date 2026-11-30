#!/usr/bin/env node
/**
 * 家庭观影清单合并脚本（把妈妈/女儿从微信发来的更新一键合并进加密片单）
 * ============================================================
 * 用法：
 *   1. 在微信复制妈妈或女儿发来的同步消息后，直接运行（macOS 自动读剪贴板）：
 *        npm run sync:watchlist
 *   2. 或指定保存的文本/JSON 文件：
 *        npm run sync:watchlist -- ./patch.txt
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getProjectRoot } from './lib/env.mjs';

const ROOT = getProjectRoot();
const WATCHLIST_FILE = path.join(ROOT, 'content', 'watchlist.json');

function readInputText() {
  const fileArg = process.argv[2];
  if (fileArg) {
    return fs.readFileSync(path.resolve(fileArg), 'utf8');
  }
  if (process.platform === 'darwin') {
    return execFileSync('pbpaste', { encoding: 'utf8' });
  }
  throw new Error('请传入同步消息文件路径，例如：npm run sync:watchlist -- patch.txt');
}

function extractPatchJson(rawText) {
  const startMarker = '---SYNC_JSON_START---';
  const endMarker = '---SYNC_JSON_END---';
  const startIdx = rawText.indexOf(startMarker);
  const endIdx = rawText.indexOf(endMarker);

  const jsonStr =
    startIdx !== -1 && endIdx > startIdx
      ? rawText.slice(startIdx + startMarker.length, endIdx).trim()
      : rawText.trim();

  const parsed = JSON.parse(jsonStr);
  if (parsed.type !== 'dalian-kl-watchlist-patch') {
    throw new Error('未识别的观影清单同步格式，请确认已完整复制网页生成的同步内容。');
  }
  return parsed;
}

function main() {
  const rawText = readInputText();
  const patch = extractPatchJson(rawText);
  const watchlist = JSON.parse(fs.readFileSync(WATCHLIST_FILE, 'utf8'));

  const byId = new Map(watchlist.map((item) => [item.id, item]));
  const existingTitles = new Set(watchlist.map((item) => item.title.trim().toLowerCase()));

  let addedCount = 0;
  let updatedCount = 0;

  // Apply added movies
  for (const item of patch.added || []) {
    if (!item?.title) continue;
    const normTitle = item.title.trim().toLowerCase();
    if (byId.has(item.id) || existingTitles.has(normTitle)) continue;

    const clean = { ...item };
    delete clean.localModified;
    clean.id = `watch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    watchlist.unshift(clean);
    byId.set(clean.id, clean);
    existingTitles.add(normTitle);
    addedCount++;
  }

  // Apply patches to existing items
  for (const [id, changes] of Object.entries(patch.patched || {})) {
    const target = byId.get(id);
    if (!target || !changes || typeof changes !== 'object') continue;
    const cleanPatch = { ...changes };
    delete cleanPatch.localModified;
    Object.assign(target, cleanPatch);
    updatedCount++;
  }

  fs.writeFileSync(WATCHLIST_FILE, JSON.stringify(watchlist, null, 2) + '\n', 'utf8');
  console.log(
    `🎬 观影清单合并完成（来自：${patch.exportedBy || '家人'}）：新增 ${addedCount} 部，更新 ${updatedCount} 部。`
  );

  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'encrypt-vault.mjs')], {
    stdio: 'inherit',
  });
}

main();
