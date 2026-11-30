import type { MediaAssetMeta, VaultEnvelope, VaultPayload } from '../types';

const SESSION_KEY_STORAGE = 'dkh_vault_passcode_session';
const LOCAL_KEY_STORAGE = 'dkh_vault_passcode_local';

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function fetchVaultEnvelope(): Promise<VaultEnvelope> {
  const res = await fetch(`./vault/vault.enc.json?t=${Date.now()}`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`无法加载家庭加密数据包 (HTTP ${res.status})`);
  }
  return (await res.json()) as VaultEnvelope;
}

export async function deriveVaultKey(
  passcode: string,
  saltB64: string,
  iterations: number
): Promise<CryptoKey> {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error('当前浏览器环境不支持 Web Crypto 安全解密，请使用 HTTPS 或 localhost 访问。');
  }
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const salt = base64ToBytes(saltB64);
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
}

export interface UnlockedVault {
  payload: VaultPayload;
  key: CryptoKey;
  updatedAt: string;
}

export async function unlockVault(
  envelope: VaultEnvelope,
  passcode: string
): Promise<UnlockedVault> {
  const trimmed = passcode.trim();
  const key = await deriveVaultKey(trimmed, envelope.salt, envelope.iterations);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);

  try {
    const plainBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    const jsonText = new TextDecoder().decode(plainBuffer);
    const payload = JSON.parse(jsonText) as VaultPayload;
    return {
      payload,
      key,
      updatedAt: envelope.updatedAt,
    };
  } catch {
    throw new Error('家庭暗号不对哦，再试一次看看？');
  }
}

/**
 * In-memory cache of decrypted object URLs so encrypted photos decrypt once per session.
 */
const decryptedMediaCache = new Map<string, string>();
const inFlightMedia = new Map<string, Promise<string>>();

export async function decryptMediaAsset(
  meta: MediaAssetMeta,
  key: CryptoKey
): Promise<string> {
  const existing = decryptedMediaCache.get(meta.id);
  if (existing) return existing;

  const pending = inFlightMedia.get(meta.id);
  if (pending) return pending;

  const task = (async () => {
    const res = await fetch(`./${meta.path}`);
    if (!res.ok) {
      throw new Error(`加密照片加载失败 (${res.status})`);
    }
    const packed = new Uint8Array(await res.arrayBuffer());
    const iv = packed.slice(0, 12);
    const ciphertext = packed.slice(12);
    const plain = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    const blob = new Blob([plain], { type: meta.mime || 'image/jpeg' });
    const objectUrl = URL.createObjectURL(blob);
    decryptedMediaCache.set(meta.id, objectUrl);
    inFlightMedia.delete(meta.id);
    return objectUrl;
  })();

  inFlightMedia.set(meta.id, task);
  return task;
}

export function clearMediaCache() {
  for (const url of decryptedMediaCache.values()) {
    URL.revokeObjectURL(url);
  }
  decryptedMediaCache.clear();
  inFlightMedia.clear();
}

export function saveStoredPasscode(passcode: string, rememberDevice: boolean) {
  try {
    sessionStorage.setItem(SESSION_KEY_STORAGE, passcode);
    if (rememberDevice) {
      localStorage.setItem(LOCAL_KEY_STORAGE, passcode);
    } else {
      localStorage.removeItem(LOCAL_KEY_STORAGE);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function loadStoredPasscode(): string | null {
  try {
    return (
      sessionStorage.getItem(SESSION_KEY_STORAGE) ||
      localStorage.getItem(LOCAL_KEY_STORAGE)
    );
  } catch {
    return null;
  }
}

export function clearStoredPasscode() {
  try {
    sessionStorage.removeItem(SESSION_KEY_STORAGE);
    localStorage.removeItem(LOCAL_KEY_STORAGE);
  } catch {
    // Ignore
  }
}
