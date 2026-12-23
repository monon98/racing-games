import type { TrackMeta } from '../types';

/**
 * 赛道的稳定身份键（排行榜与赛道库共用）：
 * - 预设赛道：`preset:<presetId>`（切换/重新生成后回到同一预设仍共享排行榜）；
 * - 自定义/导入的非预设赛道：`custom:<mode>:<seed>:v<version>`（同模式同种子同数据版本视为同一赛道）。
 * 多圈局在基础键后追加 `:laps<N>` 独立成榜（单圈局保持基础键，兼容既有单圈记录）；
 * 不使用随机 meta.id，避免每次切换/生成都换新排行榜。
 */
export function trackLeaderboardKey(
  meta: Pick<TrackMeta, 'mode' | 'presetId' | 'seed' | 'version'>,
  laps = 1,
): string {
  const base =
    meta.mode === 'preset' ? `preset:${meta.presetId ?? 'unknown'}` : `custom:${meta.mode}:${meta.seed}:v${meta.version}`;
  return laps > 1 ? `${base}:laps${Math.floor(laps)}` : base;
}
