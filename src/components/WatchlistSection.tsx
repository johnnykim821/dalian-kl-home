import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Film,
  MessageSquarePlus,
  Plus,
  RotateCcw,
  Share2,
  Shuffle,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type {
  FamilyMember,
  WatchlistCategory,
  WatchlistItem,
  WatchlistStatus,
} from '../types';
import {
  buildWatchlistSyncMessage,
  clearWatchlistLocalState,
  countPendingWatchlistChanges,
  loadWatchlistLocalState,
  mergeWatchlist,
  saveWatchlistLocalState,
  type WatchlistLocalState,
} from '../lib/localWatchlist';

interface WatchlistSectionProps {
  baseItems: WatchlistItem[];
  activeMember: FamilyMember;
}

const CATEGORIES: Array<'全部' | WatchlistCategory> = [
  '全部',
  '悬疑推理',
  '韩国电影/韩剧',
  '沈腾/国产喜剧',
  '科幻大片',
  'Netflix / Disney+ 精选',
  '纪录片/其他',
];

const STATUSES: Array<'全部' | WatchlistStatus> = [
  '全部',
  '等放假一起看',
  '想看',
  '已刷完',
];

export function WatchlistSection({ baseItems, activeMember }: WatchlistSectionProps) {
  const [localState, setLocalState] = useState<WatchlistLocalState>(() =>
    loadWatchlistLocalState()
  );
  const [selectedCategory, setSelectedCategory] = useState<'全部' | WatchlistCategory>('全部');
  const [selectedStatus, setSelectedStatus] = useState<'全部' | WatchlistStatus>('全部');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [pickedMovie, setPickedMovie] = useState<WatchlistItem | null>(null);
  const [copied, setCopied] = useState(false);
  const [commentTargetId, setCommentTargetId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  // Add movie form state
  const [newTitle, setNewTitle] = useState('');
  const [newOrig, setNewOrig] = useState('');
  const [newYear, setNewYear] = useState(String(new Date().getFullYear()));
  const [newCategory, setNewCategory] = useState<WatchlistCategory>('悬疑推理');
  const [newStatus, setNewStatus] = useState<WatchlistStatus>('等放假一起看');
  const [newPlatform, setNewPlatform] = useState('Netflix');
  const [newNote, setNewNote] = useState('');

  const items = useMemo(
    () => mergeWatchlist(baseItems, localState),
    [baseItems, localState]
  );

  const reunionItems = useMemo(
    () => items.filter((i) => i.status === '等放假一起看'),
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategory !== '全部' && item.category !== selectedCategory) return false;
      if (selectedStatus !== '全部' && item.status !== selectedStatus) return false;
      return true;
    });
  }, [items, selectedCategory, selectedStatus]);

  const pendingChanges = countPendingWatchlistChanges(localState);

  function updateLocal(next: WatchlistLocalState) {
    setLocalState(next);
    saveWatchlistLocalState(next);
  }

  function handleAddMovie(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const item: WatchlistItem = {
      id: `watch-local-${Date.now()}`,
      title: newTitle.trim(),
      originalTitle: newOrig.trim() || undefined,
      year: Number(newYear) || undefined,
      category: newCategory,
      status: newStatus,
      addedBy: activeMember,
      addedAt: new Date().toISOString().slice(0, 10),
      platform: newPlatform.trim() || undefined,
      note: newNote.trim() || `${activeMember} 加入家庭想看清单`,
      localModified: true,
    };

    updateLocal({
      ...localState,
      added: [item, ...localState.added],
    });

    setNewTitle('');
    setNewOrig('');
    setNewNote('');
    setShowAddModal(false);
  }

  function handlePatchItem(id: string, patch: Partial<WatchlistItem>) {
    const prevPatch = localState.patched[id] || {};
    updateLocal({
      ...localState,
      patched: {
        ...localState.patched,
        [id]: { ...prevPatch, ...patch },
      },
    });
  }

  function handleAddComment(item: WatchlistItem) {
    const text = commentDraft.trim();
    if (!text) return;
    const nextNotes = [...(item.familyNotes || []), { author: activeMember, text }];
    handlePatchItem(item.id, { familyNotes: nextNotes });
    setCommentDraft('');
    setCommentTargetId(null);
  }

  function handleRandomPick() {
    const pool = reunionItems.length > 0 ? reunionItems : items.filter((i) => i.status !== '已刷完');
    if (pool.length === 0) return;
    const randomItem = pool[Math.floor(Math.random() * pool.length)];
    setPickedMovie(randomItem);
  }

  const syncMessage = useMemo(
    () => buildWatchlistSyncMessage(localState, items, activeMember),
    [localState, items, activeMember]
  );

  async function handleCopySync() {
    try {
      await navigator.clipboard.writeText(syncMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback: user can select text directly from textarea
    }
  }

  function handleClearLocal() {
    clearWatchlistLocalState();
    setLocalState({ added: [], patched: {}, removedIds: [] });
    setShowSyncModal(false);
  }

  return (
    <section aria-label="家庭观影清单">
      <div className="section-bar">
        <div>
          <h2 className="section-title">家庭观影清单</h2>
          <p className="section-desc">
            爸爸、妈妈、女儿共同维护的私家片单，寒暑假团聚直接挑片不纠结（当前身份：
            <strong>{activeMember}</strong>）
          </p>
        </div>

        <div className="watchlist-actions">
          <button type="button" className="btn-secondary" onClick={handleRandomPick}>
            <Shuffle size={15} />
            随机抽一部今晚看
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setShowSyncModal(true)}
          >
            <Share2 size={15} />
            同步给爸爸
            {pendingChanges > 0 && (
              <span className="nav-badge" style={{ marginLeft: 2 }}>
                {pendingChanges}
              </span>
            )}
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setShowAddModal(true)}
          >
            <Plus size={16} />
            添加想看影片
          </button>
        </div>
      </div>

      {/* Reunion Spotlight Strip */}
      <div className="reunion-spotlight">
        <div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              fontWeight: 700,
              color: 'var(--kl-sunset-deep)',
              marginBottom: 4,
            }}
          >
            <Sparkles size={14} /> 寒暑假团聚专属片池
          </div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>
            当前已有 <span style={{ color: 'var(--kl-sunset-deep)' }}>{reunionItems.length}</span>{' '}
            部影片标记为「等放假一起看」，共收录 {items.length} 部好片
          </div>
          {pickedMovie && (
            <div
              style={{
                marginTop: 8,
                fontSize: 13.5,
                color: 'var(--dl-sea)',
                fontWeight: 600,
              }}
            >
              🎲 今晚家庭影院推荐：《{pickedMovie.title}》（{pickedMovie.category} · {pickedMovie.addedBy} 推荐）
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className={`chip ${selectedStatus === st ? 'sea-active' : ''}`}
              onClick={() => setSelectedStatus(st)}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Category Filter */}
      <div className="filter-row" role="tablist" aria-label="影片类型筛选">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`chip ${selectedCategory === cat ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Movies Grid */}
      <div className="watchlist-grid">
        {filteredItems.map((item) => (
          <article
            key={item.id}
            className={`movie-card ${item.status === '等放假一起看' ? 'reunion' : ''}`}
          >
            <div className="movie-top">
              <div>
                <h3 className="movie-title">{item.title}</h3>
                {item.originalTitle && (
                  <div className="movie-orig">
                    {item.originalTitle}
                    {item.year ? ` · ${item.year}` : ''}
                  </div>
                )}
              </div>
              <span className={`status-badge status-${item.status}`}>{item.status}</span>
            </div>

            <div className="movie-meta-tags">
              <span className="meta-pill">{item.category}</span>
              {item.platform && <span className="meta-pill">{item.platform}</span>}
              <span className="meta-pill">{item.addedBy} 推荐</span>
              {item.localModified && <span className="local-dot">本机待同步</span>}
            </div>

            <p className="movie-note">{item.note}</p>

            {item.familyNotes && item.familyNotes.length > 0 && (
              <div className="family-notes-box">
                {item.familyNotes.map((fn, idx) => (
                  <div key={idx} className="family-note-line">
                    <strong>{fn.author}：</strong>
                    {fn.text}
                  </div>
                ))}
              </div>
            )}

            {commentTargetId === item.id && (
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  placeholder={`以「${activeMember}」身份写一句观影短评...`}
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddComment(item);
                  }}
                  style={{
                    flex: 1,
                    padding: '7px 10px',
                    borderRadius: 10,
                    border: '1px solid var(--border-subtle)',
                    fontSize: 13,
                  }}
                />
                <button
                  type="button"
                  className="btn-sea"
                  style={{ padding: '7px 12px', fontSize: 12.5 }}
                  onClick={() => handleAddComment(item)}
                >
                  保存
                </button>
              </div>
            )}

            <div className="movie-controls">
              <select
                aria-label={`修改《${item.title}》观影状态`}
                className="status-select"
                value={item.status}
                onChange={(e) =>
                  handlePatchItem(item.id, {
                    status: e.target.value as WatchlistStatus,
                  })
                }
              >
                <option value="等放假一起看">等放假一起看</option>
                <option value="想看">想看</option>
                <option value="已刷完">已刷完</option>
              </select>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="star-row" title="家庭评分">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`star-btn ${(item.rating || 0) >= n ? 'filled' : ''}`}
                      aria-label={`评分 ${n} 星`}
                      onClick={() => handlePatchItem(item.id, { rating: n })}
                    >
                      <Star
                        size={15}
                        fill={(item.rating || 0) >= n ? 'currentColor' : 'none'}
                      />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: '5px 9px', fontSize: 12 }}
                  onClick={() =>
                    setCommentTargetId((cur) => (cur === item.id ? null : item.id))
                  }
                >
                  <MessageSquarePlus size={13} />
                  短评
                </button>
              </div>
            </div>
          </article>
        ))}

        {filteredItems.length === 0 && (
          <div
            className="card"
            style={{
              gridColumn: '1 / -1',
              padding: 36,
              textAlign: 'center',
              color: 'var(--ink-muted)',
            }}
          >
            <Film size={28} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
            这个筛选条件下还没有影片，点右上角「添加想看影片」加一部吧！
          </div>
        )}
      </div>

      {/* Add Movie Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>加入家庭观影清单</h3>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: 6 }}
                onClick={() => setShowAddModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form className="form-grid" onSubmit={handleAddMovie}>
              <div className="field">
                <label>片名 / 剧名 *</label>
                <input
                  type="text"
                  required
                  placeholder="例如：唐人街探案 / 黑暗荣耀 / 星际穿越"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label>原名 / 英文名（可选）</label>
                  <input
                    type="text"
                    placeholder="例如：Interstellar"
                    value={newOrig}
                    onChange={(e) => setNewOrig(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>年份</label>
                  <input
                    type="number"
                    min={1950}
                    max={2035}
                    value={newYear}
                    onChange={(e) => setNewYear(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label>分类</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as WatchlistCategory)}
                  >
                    {CATEGORIES.filter((c) => c !== '全部').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>观影计划</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as WatchlistStatus)}
                  >
                    <option value="等放假一起看">等放假一起看</option>
                    <option value="想看">想看</option>
                    <option value="已刷完">已刷完</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>播放平台（可选）</label>
                <input
                  type="text"
                  placeholder="Netflix / Disney+ / 爱奇艺 / 院线"
                  value={newPlatform}
                  onChange={(e) => setNewPlatform(e.target.value)}
                />
              </div>

              <div className="field">
                <label>推荐理由（以「{activeMember}」身份添加）</label>
                <textarea
                  rows={3}
                  placeholder="为什么想看？比如“同学强烈推荐，悬疑反转超多！”"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  取消
                </button>
                <button type="submit" className="btn-primary">
                  加入家庭片单
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sync to Dad Modal */}
      {showSyncModal && (
        <div className="modal-backdrop" onClick={() => setShowSyncModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>同步片单更新给爸爸</h3>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: 6 }}
                onClick={() => setShowSyncModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              为了保证零服务器、加密隐私且大连不用 VPN 秒开，妈妈和女儿在网页里新增的电影和评分会先保存在当前设备。点下方「一键复制」直接发到家庭微信群，爸爸在 MacBook 上执行一条 <code>npm run sync:watchlist</code> 就能加密同步给全家人！
            </p>

            {pendingChanges === 0 ? (
              <div className="lock-hint" style={{ marginTop: 0 }}>
                当前设备暂时还没有未同步的新增或修改记录～
              </div>
            ) : (
              <>
                <textarea className="sync-code-box" readOnly value={syncMessage} />
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginTop: 14,
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleClearLocal}
                  >
                    <RotateCcw size={14} />
                    清空本机暂存（爸爸已同步后点我）
                  </button>
                  <button type="button" className="btn-primary" onClick={handleCopySync}>
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    {copied ? '已复制，去微信发给爸爸吧' : '一键复制发到微信群'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
