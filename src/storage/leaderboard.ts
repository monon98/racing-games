import type { LeaderboardEntry } from '../types';

export interface LeaderboardUpdate {
  /** 合并并截断到 limit 后的榜单 */
  entries: LeaderboardEntry[];
  /** 新成绩在合并后完整榜单中的 1 起名次（截断前计算） */
  rank: number;
  /** 写入前榜内最好成绩；首个成绩时为 undefined */
  previousBestMs?: number;
  /** 仅当已有旧最佳且新成绩更快时为 true（首个成绩不算新纪录） */
  isNewBest: boolean;
}

/**
 * 将新成绩并入排行榜（不修改入参）：
 * - 按 lapTimeMs 升序；同成绩旧记录在前、新记录排在其后（追加后稳定排序）；
 * - rank 在截断前计算，榜外成绩可拿到名次但不会出现在 entries 中。
 */
export function mergeLeaderboard(
  existing: readonly LeaderboardEntry[],
  entry: LeaderboardEntry,
  limit: number,
): LeaderboardUpdate {
  const previousBestMs = existing.length > 0 ? Math.min(...existing.map((e) => e.lapTimeMs)) : undefined;
  const merged = [...existing, entry];
  merged.sort((a, b) => a.lapTimeMs - b.lapTimeMs);
  const rank = existing.filter((e) => e.lapTimeMs <= entry.lapTimeMs).length + 1;
  const entries = merged.slice(0, Math.max(0, limit));
  const isNewBest = previousBestMs !== undefined && entry.lapTimeMs < previousBestMs;
  return { entries, rank, previousBestMs, isNewBest };
}

/** 某位玩家在当前榜内的个人最好成绩（按用时最小）；没有记录时返回 undefined */
export function pickPersonalBestMs(
  entries: readonly LeaderboardEntry[],
  playerName: string,
): number | undefined {
  let best: number | undefined;
  for (const entry of entries) {
    if (entry.playerName !== playerName) continue;
    if (best === undefined || entry.lapTimeMs < best) best = entry.lapTimeMs;
  }
  return best;
}
