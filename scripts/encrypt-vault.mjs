#!/usr/bin/env node
/**
 * Build-time AES-256-GCM Vault Encryptor
 * --------------------------------------
 * Reads plaintext family content from `content/*.json` and `content/media/*`,
 * derives a 256-bit key using PBKDF2-HMAC-SHA256 from FAMILY_PASSCODE,
 * and outputs encrypted ciphertext into `public/vault/`:
 *   - public/vault/vault.enc.json  (manifest + encrypted JSON payload)
 *   - public/vault/media/<id>.enc  (encrypted binary media: [12-byte IV][ciphertext][16-byte GCM tag])
 *
 * Zero plaintext diary entries, photos, watchlist items, or study notes ever enter `dist/`.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getProjectRoot, loadEnv } from './lib/env.mjs';

const ROOT = getProjectRoot();
loadEnv(ROOT);

const PBKDF2_ITERATIONS = 210_000;
const CONTENT_DIR = path.join(ROOT, 'content');
const MEDIA_SRC_DIR = path.join(CONTENT_DIR, 'media');
const VAULT_OUT_DIR = path.join(ROOT, 'public', 'vault');
const MEDIA_OUT_DIR = path.join(VAULT_OUT_DIR, 'media');

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--passcode' && argv[i + 1]) {
      args.passcode = argv[i + 1];
      i++;
    }
  }
  return args;
}

function readJson(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

function encryptBytes(plainBuffer, key) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  // Web Crypto API expects ciphertext + authTag concatenated
  return { iv, ciphertextWithTag: Buffer.concat([encrypted, authTag]) };
}

function main() {
  const cli = parseArgs(process.argv.slice(2));
  const passcode = (cli.passcode || process.env.FAMILY_PASSCODE || 'dalian-kl-2028').trim();
  const isDefaultPasscode = passcode === 'dalian-kl-2028';
  const passcodeHint =
    process.env.FAMILY_PASSCODE_HINT ||
    (isDefaultPasscode ? '默认演示口令：dalian-kl-2028（正式部署前请在 .env 中修改）' : '');

  if (!passcode || passcode.length < 4) {
    console.error('❌ FAMILY_PASSCODE 长度至少需要 4 位，请在 .env 中配置。');
    process.exit(1);
  }

  const sitePath = path.join(CONTENT_DIR, 'site.json');
  const existingVaultPath = path.join(VAULT_OUT_DIR, 'vault.enc.json');
  if (!fs.existsSync(sitePath) && fs.existsSync(existingVaultPath)) {
    console.log('🔐 未检测到本地明文 content/，复用已提交的加密保险箱 public/vault/。');
    return;
  }

  const site = readJson(sitePath);
  const diary = readJson(path.join(CONTENT_DIR, 'diary.json'));
  const watchlist = readJson(path.join(CONTENT_DIR, 'watchlist.json'));
  const study = readJson(path.join(CONTENT_DIR, 'study.json'));

  const salt = crypto.randomBytes(16);
  const derivedKey = crypto.pbkdf2Sync(passcode, salt, PBKDF2_ITERATIONS, 32, 'sha256');

  fs.mkdirSync(MEDIA_OUT_DIR, { recursive: true });

  // Encrypt referenced media files with opaque hashed filenames so filenames never leak metadata
  const mediaIndex = {};
  const referencedMedia = new Set();
  for (const entry of diary) {
    for (const photo of entry.photos || []) {
      if (photo.media) referencedMedia.add(photo.media);
    }
  }

  // Clean old encrypted media files before writing fresh ones
  for (const existing of fs.readdirSync(MEDIA_OUT_DIR)) {
    if (existing.endsWith('.enc')) {
      fs.unlinkSync(path.join(MEDIA_OUT_DIR, existing));
    }
  }

  let encryptedMediaCount = 0;
  for (const relName of referencedMedia) {
    const safeName = path.basename(relName);
    const fullPath = path.join(MEDIA_SRC_DIR, safeName);
    if (!fs.existsSync(fullPath)) {
      console.warn(`⚠️  找不到照片文件: content/media/${safeName}，已跳过`);
      continue;
    }
    const ext = path.extname(safeName).toLowerCase();
    const mime = MIME_BY_EXT[ext] || 'image/jpeg';
    const rawBytes = fs.readFileSync(fullPath);

    // Deterministic opaque hash per content+salt so URLs don't reveal original names
    const assetId = crypto
      .createHash('sha256')
      .update(salt)
      .update(safeName)
      .digest('hex')
      .slice(0, 16);

    const { iv, ciphertextWithTag } = encryptBytes(rawBytes, derivedKey);
    // Binary format: [12-byte IV][ciphertext + 16-byte GCM tag]
    const packed = Buffer.concat([iv, ciphertextWithTag]);
    fs.writeFileSync(path.join(MEDIA_OUT_DIR, `${assetId}.enc`), packed);

    mediaIndex[safeName] = {
      id: assetId,
      path: `vault/media/${assetId}.enc`,
      mime,
      bytes: rawBytes.length,
    };
    encryptedMediaCount++;
  }

  const payload = {
    version: 1,
    encryptedAt: new Date().toISOString(),
    site,
    diary,
    watchlist,
    study,
    mediaIndex,
  };

  const payloadBytes = Buffer.from(JSON.stringify(payload), 'utf8');
  const { iv, ciphertextWithTag } = encryptBytes(payloadBytes, derivedKey);

  const vaultEnvelope = {
    v: 1,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    ciphertext: ciphertextWithTag.toString('base64'),
    updatedAt: new Date().toISOString(),
    hint: passcodeHint,
    // Minimal non-sensitive shell title for the lock screen
    publicBrand: {
      title: site.siteTitle || '星海与吉隆坡',
      subtitle: 'Dalian ↔ KL · 私密家庭云端空间',
    },
  };

  fs.writeFileSync(
    path.join(VAULT_OUT_DIR, 'vault.enc.json'),
    JSON.stringify(vaultEnvelope, null, 2),
    'utf8'
  );

  console.log(
    `🔐 家庭保险箱加密完成：${diary.length} 篇日记 · ${watchlist.length} 部片单 · ${study.majors.length} 个专业 · ${study.readings.length} 篇英语 · ${encryptedMediaCount} 张加密照片`
  );
  if (isDefaultPasscode) {
    console.log('ℹ️  当前使用默认演示口令 (dalian-kl-2028)。正式上线前请复制 .env.example 为 .env 并修改 FAMILY_PASSCODE。');
  }
}

main();
