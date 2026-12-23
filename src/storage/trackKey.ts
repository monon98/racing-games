import type { TrackMeta } from '../types';

/**
 * 赛道的稳定身份键（排行榜与赛道库共用）：
 * - 预设赛道：`preset:<presetId>`（切换/重新生成后回到同一预设仍共享排行榜）；
 * - 自定义/导入的非预设赛道：`custom:<mode>:<seed>:v<version>`（同模式同种子同数据版本视为同一赛道）。
 * 不使用随机 meta.id，避免每次切换/生成都换新排行榜。
 */
export function trackLeaderboardKey(meta: Pick<TrackMeta, 'mode' | 'presetId' | 'seed' | 'version'>): string {
  if (meta.mode === 'preset') return `preset:${meta.presetId ?? 'unknown'}`;
  return `custom:${meta.mode}:${meta.seed}:v${meta.version}`;
}
