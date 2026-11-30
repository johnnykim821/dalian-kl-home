import type { FamilyMember, WatchlistItem } from '../types';

const OVERRIDES_KEY = 'dkh_watchlist_local_overrides_v1';
const ACTIVE_MEMBER_KEY = 'dkh_active_member_v1';
const READ_PROGRESS_KEY = 'dkh_readings_done_v1';

export interface WatchlistLocalState {
  added: WatchlistItem[];
  patched: Record<string, Partial<WatchlistItem>>;
  removedIds: string[];
}

const EMPTY_STATE: WatchlistLocalState = {
  added: [],
  patched: {},
  removedIds: [],
};

export function loadWatchlistLocalState(): WatchlistLocalState {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as Partial<WatchlistLocalState>;
    return {
      added: Array.isArray(parsed.added) ? parsed.added : [],
      patched: parsed.patched && typeof parsed.patched === 'object' ? parsed.patched : {},
      removedIds: Array.isArray(parsed.removedIds) ? parsed.removedIds : [],
    };
  } catch {
    return EMPTY_STATE;
  }
}

export function saveWatchlistLocalState(state: WatchlistLocalState) {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function clearWatchlistLocalState() {
  try {
    localStorage.removeItem(OVERRIDES_KEY);
  } catch {
    // Ignore
  }
}

export function mergeWatchlist(
  baseItems: WatchlistItem[],
  localState: WatchlistLocalState
): WatchlistItem[] {
  const removed = new Set(localState.removedIds);
  const baseById = new Map<string, WatchlistItem>();

  for (const item of baseItems) {
    if (removed.has(item.id)) continue;
    const patch = localState.patched[item.id];
    if (patch) {
      baseById.set(item.id, { ...item, ...patch, localModified: true });
    } else {
      baseById.set(item.id, item);
    }
  }

  const addedFiltered = localState.added
    .filter((item) => !removed.has(item.id) && !baseById.has(item.id))
    .map((item) => {
      const patch = localState.patched[item.id];
      return { ...item, ...(patch || {}), localModified: true };
    });

  return [...addedFiltered, ...Array.from(baseById.values())];
}

export function countPendingWatchlistChanges(localState: WatchlistLocalState): number {
  return (
    localState.added.length +
    Object.keys(localState.patched).length +
    localState.removedIds.length
  );
}

/**
 * Generates a friendly WeChat-ready share block containing both human summary and
 * structured JSON that Dad can feed straight into `npm run sync:watchlist`.
 */
export function buildWatchlistSyncMessage(
  localState: WatchlistLocalState,
  allItems: WatchlistItem[],
  sender: FamilyMember
): string {
  const byId = new Map(allItems.map((i) => [i.id, i]));
  const lines: string[] = [
    `🎬 【星海与吉隆坡】观影清单更新（来自：${sender}）`,
    '',
  ];

  if (localState.added.length > 0) {
    lines.push('✨ 新增想看：');
    for (const item of localState.added) {
      lines.push(`- 《${item.title}》[${item.category} · ${item.status}] ${item.note ? `— ${item.note}` : ''}`);
    }
    lines.push('');
  }

  const patchedEntries = Object.entries(localState.patched);
  if (patchedEntries.length > 0) {
    lines.push('✏️ 状态/评分更新：');
    for (const [id, patch] of patchedEntries) {
      const current = byId.get(id);
      const name = current?.title || id;
      const parts: string[] = [];
      if (patch.status) parts.push(`状态→${patch.status}`);
      if (patch.rating) parts.push(`评分 ${patch.rating}★`);
      if (patch.familyNotes) parts.push(`新增家庭影评`);
      lines.push(`- 《${name}》${parts.join('，') || '已修改'}`);
    }
    lines.push('');
  }

  const payload = {
    type: 'dalian-kl-watchlist-patch',
    version: 1,
    exportedAt: new Date().toISOString(),
    exportedBy: sender,
    added: localState.added,
    patched: localState.patched,
    removedIds: localState.removedIds,
  };

  lines.push('---SYNC_JSON_START---');
  lines.push(JSON.stringify(payload));
  lines.push('---SYNC_JSON_END---');
  return lines.join('\n');
}

export function loadActiveMember(): FamilyMember {
  try {
    const saved = localStorage.getItem(ACTIVE_MEMBER_KEY);
    if (saved === '爸爸' || saved === '妈妈' || saved === '女儿') return saved;
  } catch {
    // Ignore
  }
  return '女儿';
}

export function saveActiveMember(member: FamilyMember) {
  try {
    localStorage.setItem(ACTIVE_MEMBER_KEY, member);
  } catch {
    // Ignore
  }
}

export function loadCompletedReadings(): string[] {
  try {
    const raw = localStorage.getItem(READ_PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCompletedReadings(ids: string[]) {
  try {
    localStorage.setItem(READ_PROGRESS_KEY, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}
