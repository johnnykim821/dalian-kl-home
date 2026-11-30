import { useEffect, useState } from 'react';
import {
  BookHeart,
  Film,
  GraduationCap,
  Lock,
  Sun,
} from 'lucide-react';
import type { FamilyMember, VaultEnvelope } from './types';
import {
  clearMediaCache,
  clearStoredPasscode,
  fetchVaultEnvelope,
  loadStoredPasscode,
  saveStoredPasscode,
  unlockVault,
  type UnlockedVault,
} from './lib/vaultCrypto';
import { loadActiveMember, saveActiveMember } from './lib/localWatchlist';
import { LockScreen } from './components/LockScreen';
import { DualCityBanner } from './components/DualCityBanner';
import { DiarySection } from './components/DiarySection';
import { WatchlistSection } from './components/WatchlistSection';
import { StudyHubSection } from './components/StudyHubSection';

type TabKey = 'diary' | 'watchlist' | 'study';

export default function App() {
  const [envelope, setEnvelope] = useState<VaultEnvelope | null>(null);
  const [loadingEnvelope, setLoadingEnvelope] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [vault, setVault] = useState<UnlockedVault | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('diary');
  const [activeMember, setActiveMember] = useState<FamilyMember>(() =>
    loadActiveMember()
  );

  useEffect(() => {
    let active = true;
    fetchVaultEnvelope()
      .then(async (env) => {
        if (!active) return;
        setEnvelope(env);
        setLoadingEnvelope(false);

        const savedPasscode = loadStoredPasscode();
        if (savedPasscode) {
          setUnlocking(true);
          try {
            const unlocked = await unlockVault(env, savedPasscode);
            if (active) setVault(unlocked);
          } catch {
            clearStoredPasscode();
          } finally {
            if (active) setUnlocking(false);
          }
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : '加载加密数据包失败');
        setLoadingEnvelope(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleUnlock(passcode: string, rememberDevice: boolean) {
    if (!envelope) return;
    setUnlocking(true);
    setUnlockError(null);
    try {
      const unlocked = await unlockVault(envelope, passcode);
      saveStoredPasscode(passcode.trim(), rememberDevice);
      setVault(unlocked);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '解密失败，请核对家庭暗号';
      setUnlockError(msg);
      throw err;
    } finally {
      setUnlocking(false);
    }
  }

  function handleLockOut() {
    clearStoredPasscode();
    clearMediaCache();
    setVault(null);
    setUnlockError(null);
  }

  function handleMemberChange(member: FamilyMember) {
    setActiveMember(member);
    saveActiveMember(member);
  }

  if (!vault) {
    return (
      <LockScreen
        envelope={envelope}
        loadingEnvelope={loadingEnvelope}
        loadError={loadError}
        unlocking={unlocking}
        error={unlockError}
        onUnlock={handleUnlock}
      />
    );
  }

  const { payload, key } = vault;
  const reunionCount = payload.watchlist.filter((w) => w.status === '等放假一起看').length;

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="top-header-inner">
          <div className="brand-group">
            <div className="brand-icon" aria-hidden="true">
              <Sun size={20} />
            </div>
            <div>
              <h1 className="brand-title">{payload.site.siteTitle}</h1>
              <div className="brand-sub">Dalian ↔ KL · 加密家庭小站</div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="主导航">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'diary' ? 'active' : ''}`}
              onClick={() => setActiveTab('diary')}
            >
              <BookHeart size={16} />
              <span>KL 日记</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'watchlist' ? 'active' : ''}`}
              onClick={() => setActiveTab('watchlist')}
            >
              <Film size={16} />
              <span>观影清单</span>
              {reunionCount > 0 && <span className="nav-badge">{reunionCount}</span>}
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'study' ? 'active' : ''}`}
              onClick={() => setActiveTab('study')}
            >
              <GraduationCap size={16} />
              <span>高考加油站</span>
            </button>
          </nav>

          <div className="header-actions">
            <div className="member-picker" title="切换当前家庭成员身份">
              {payload.site.familyMembers.map((member) => (
                <button
                  key={member}
                  type="button"
                  className={`member-pill ${activeMember === member ? 'active' : ''}`}
                  onClick={() => handleMemberChange(member)}
                >
                  {member}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="lock-out-btn"
              title="立即锁定小站"
              onClick={handleLockOut}
            >
              <Lock size={14} />
              <span>锁门</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        <DualCityBanner
          site={payload.site}
          onOpenStudy={() => setActiveTab('study')}
        />

        {activeTab === 'diary' && (
          <DiarySection
            entries={payload.diary}
            mediaIndex={payload.mediaIndex}
            vaultKey={key}
          />
        )}

        {activeTab === 'watchlist' && (
          <WatchlistSection
            baseItems={payload.watchlist}
            activeMember={activeMember}
          />
        )}

        {activeTab === 'study' && (
          <StudyHubSection gaokao={payload.site.gaokao} study={payload.study} />
        )}
      </main>

      <footer className="app-footer">
        <div>
          {payload.site.siteTitle} · 专属于爸爸、妈妈与女儿的私密云端小站 · 数据最近加密更新于{' '}
          {new Date(vault.updatedAt).toLocaleString('zh-CN', {
            timeZone: 'Asia/Shanghai',
            hour12: false,
          })}
        </div>
        <div style={{ marginTop: 4 }}>
          纯静态零海外依赖（大连直连秒开） · AES-256-GCM 端到端加密保护
        </div>
      </footer>
    </div>
  );
}
