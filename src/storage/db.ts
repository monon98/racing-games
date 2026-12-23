import { LEADERBOARD_SIZE, TRACK_LIBRARY_SIZE } from '../config';
import { mergeLeaderboard, type LeaderboardUpdate } from './leaderboard';
import { trackLeaderboardKey } from './trackKey';
import type { LeaderboardEntry, Point3, TrackMeta, TrackPackage } from '../types';

const DB_NAME = 'racing-game';
// v2 曾短暂加入 presets store（本地文件预设），随即按用户决策收回改走代码文件；
// v3 升级时删除该 store（IndexedDB 不允许降版本号，只能用更高版本清理）。
// v4 新增 library store：自动保存自定义/导入赛道，支持切回历史赛道并保留各自排行榜。
const DB_VERSION = 4;
const TRACKS = 'tracks';
const PRESETS = 'presets';
const LEADERBOARD = 'leaderboard';
const LIBRARY = 'library';
const ACTIVE_KEY = 'active';

/** 赛道库行（按稳定赛道键存储；GLB 可再导出，不重复占用空间） */
interface LibraryRow {
  key: string;
  meta: TrackMeta;
  centerline: Point3[];
  glb: Blob | null;
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function getDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(TRACKS)) {
          db.createObjectStore(TRACKS, { keyPath: 'key' });
        }
        if (db.objectStoreNames.contains(PRESETS)) {
          db.deleteObjectStore(PRESETS);
        }
        if (!db.objectStoreNames.contains(LEADERBOARD)) {
          db.createObjectStore(LEADERBOARD, { keyPath: 'trackId' });
        }
        if (!db.objectStoreNames.contains(LIBRARY)) {
          db.createObjectStore(LIBRARY, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function loadActiveTrack(): Promise<TrackPackage | undefined> {
  const db = await getDb();
  const row = await request(db.transaction(TRACKS).objectStore(TRACKS).get(ACTIVE_KEY));
  return row ? (row as TrackPackage) : undefined;
}

export async function saveActiveTrack(track: TrackPackage): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(TRACKS, 'readwrite');
  tx.objectStore(TRACKS).put({ key: ACTIVE_KEY, ...track });
  await transactionDone(tx);
}

/** 替换活动赛道（单活动赛道；排行榜按赛道身份保留，不再清除） */
export async function replaceActiveTrack(track: TrackPackage): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(TRACKS, 'readwrite');
  tx.objectStore(TRACKS).put({ key: ACTIVE_KEY, ...track });
  await transactionDone(tx);
}

/** 旧版本按随机 meta.id 存的排行榜迁移到稳定赛道键（合并后删除旧键；无旧数据时为 no-op） */
export async function migrateLeaderboard(oldId: string, newId: string): Promise<void> {
  if (oldId === newId) return;
  const db = await getDb();
  const tx = db.transaction(LEADERBOARD, 'readwrite');
  const store = tx.objectStore(LEADERBOARD);
  const oldRow = (await request(store.get(oldId))) as { entries?: LeaderboardEntry[] } | undefined;
  if (!oldRow) return;
  const newRow = (await request(store.get(newId))) as { entries?: LeaderboardEntry[] } | undefined;
  const merged = [...(oldRow.entries ?? []), ...(newRow?.entries ?? [])];
  merged.sort((a, b) => a.lapTimeMs - b.lapTimeMs);
  store.put({ trackId: newId, entries: merged.slice(0, LEADERBOARD_SIZE) });
  store.delete(oldId);
  await transactionDone(tx);
}

/** 保存自定义/导入赛道到赛道库（同稳定键覆盖更新；最多保留 TRACK_LIBRARY_SIZE 条，LRU 淘汰） */
export async function saveLibraryTrack(track: TrackPackage): Promise<void> {
  if (track.meta.mode === 'preset') return;
  const db = await getDb();
  const tx = db.transaction(LIBRARY, 'readwrite');
  const store = tx.objectStore(LIBRARY);
  const row: LibraryRow = {
    key: trackLeaderboardKey(track.meta),
    meta: track.meta,
    centerline: track.centerline,
    glb: null,
    savedAt: Date.now(),
  };
  store.put(row);
  const all = (await request(store.getAll())) as LibraryRow[];
  all.sort((a, b) => b.savedAt - a.savedAt);
  for (const stale of all.slice(TRACK_LIBRARY_SIZE)) store.delete(stale.key);
  await transactionDone(tx);
}

/** 列出赛道库中的赛道（最近保存在前） */
export async function listLibraryTracks(): Promise<TrackPackage[]> {
  const db = await getDb();
  const rows = (await request(db.transaction(LIBRARY).objectStore(LIBRARY).getAll())) as LibraryRow[];
  rows.sort((a, b) => b.savedAt - a.savedAt);
  return rows.map((row) => ({ meta: row.meta, centerline: row.centerline, glb: row.glb }));
}

export async function getLeaderboard(trackId: string): Promise<LeaderboardEntry[]> {
  const db = await getDb();
  const row = await request(db.transaction(LEADERBOARD).objectStore(LEADERBOARD).get(trackId));
  return row ? row.entries : [];
}

export async function addLeaderboardEntry(entry: LeaderboardEntry): Promise<LeaderboardUpdate> {
  const db = await getDb();
  const tx = db.transaction(LEADERBOARD, 'readwrite');
  const store = tx.objectStore(LEADERBOARD);
  const row = await request(store.get(entry.trackId));
  const existing: LeaderboardEntry[] = row ? row.entries : [];
  const update = mergeLeaderboard(existing, entry, LEADERBOARD_SIZE);
  store.put({ trackId: entry.trackId, entries: update.entries });
  await transactionDone(tx);
  return update;
}
