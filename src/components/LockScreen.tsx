import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, Sun, Waves } from 'lucide-react';
import type { VaultEnvelope } from '../types';

interface LockScreenProps {
  envelope: VaultEnvelope | null;
  loadingEnvelope: boolean;
  loadError: string | null;
  unlocking: boolean;
  error: string | null;
  onUnlock: (passcode: string, rememberDevice: boolean) => Promise<void>;
}

export function LockScreen({
  envelope,
  loadingEnvelope,
  loadError,
  unlocking,
  error,
  onUnlock,
}: LockScreenProps) {
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [remember, setRemember] = useState(true);
  const [shakeTick, setShakeTick] = useState(0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!passcode.trim() || unlocking) return;
    try {
      await onUnlock(passcode, remember);
    } catch {
      setShakeTick((n) => n + 1);
    }
  }

  const title = envelope?.publicBrand?.title || '星海与吉隆坡';
  const subtitle = envelope?.publicBrand?.subtitle || 'Dalian ↔ KL · 私密家庭云端空间';

  return (
    <div className="lock-screen">
      <div key={shakeTick} className={`lock-card ${error ? 'shake' : ''}`}>
        <div className="lock-emblem" aria-hidden="true">
          <Lock size={26} />
        </div>

        <h1 className="lock-title">{title}</h1>
        <p className="lock-subtitle">{subtitle}</p>

        <div className="lock-route-pill">
          <Waves size={14} color="#234B6E" />
          <span>大连 · 星海湾</span>
          <span className="lock-route-dot" style={{ background: '#234B6E' }} />
          <span style={{ opacity: 0.5 }}>··· UTC+8 ···</span>
          <span className="lock-route-dot" style={{ background: '#D96B43' }} />
          <span>吉隆坡 · KL</span>
          <Sun size={14} color="#D96B43" />
        </div>

        {loadingEnvelope ? (
          <p style={{ textAlign: 'center', fontSize: 14, color: 'var(--ink-secondary)' }}>
            正在连接家庭云端保险箱...
          </p>
        ) : loadError ? (
          <div className="lock-error">{loadError}</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="lock-input-wrap">
              <input
                type={showPasscode ? 'text' : 'password'}
                className="lock-input"
                placeholder="请输入家庭访问暗号"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                autoFocus
                autoComplete="current-password"
                disabled={unlocking}
              />
              <button
                type="button"
                className="lock-eye-btn"
                aria-label={showPasscode ? '隐藏口令' : '显示口令'}
                onClick={() => setShowPasscode((v) => !v)}
              >
                {showPasscode ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <div className="lock-remember">
              <label>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span>在本设备记住暗号（下次直接进屋）</span>
              </label>
            </div>

            <button
              type="submit"
              className="btn-primary lock-submit"
              disabled={unlocking || !passcode.trim()}
            >
              {unlocking ? '正在使用 AES-256 解密家庭空间...' : '推门进屋'}
            </button>

            {error && <div className="lock-error">{error}</div>}

            {envelope?.hint && <div className="lock-hint">💡 {envelope.hint}</div>}
          </form>
        )}

        <div className="lock-security-foot">
          <ShieldCheck size={14} />
          <span>全部日记、照片与学习资料均经 AES-256-GCM 端到端静态加密</span>
        </div>
      </div>
    </div>
  );
}
