/** 赛道来源：preset = 官方预设（固定布局）；simple/complex = 自定义随机生成；editor = 手动编辑（中心线随赛道包保存） */
export type TrackMode = 'preset' | 'simple' | 'complex' | 'editor';

/** 可选圈数：单圈 / 3 圈 / 5 圈 */
export type LapCount = 1 | 3 | 5;

export interface TrackMeta {
  id: string;
  mode: TrackMode;
  seed: number;
  /** preset 模式下的预设 ID（自定义生成时为 null） */
  presetId: string | null;
  createdAt: number;
  version: number;
}

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** IndexedDB 中存储的赛道包：元数据 + 中心线（功能数据）+ GLB（可再导出） */
export interface TrackPackage {
  meta: TrackMeta;
  centerline: Point3[];
  glb: Blob | null;
}

export interface LeaderboardEntry {
  trackId: string;
  playerName: string;
  lapTimeMs: number;
  timePenaltyMs: number;
  distancePenaltyM: number;
  flips: number;
  date: number;
  /** 可选：该成绩的圈数（旧记录缺省视为单圈） */
  laps?: number;
  /** 可选：多圈成绩中最快一圈用时（不含惩罚分摊） */
  bestLapMs?: number;
}

export interface PlayerSettings {
  playerName: string;
  carColor: string;
  trackMode: TrackMode;
  /** 预设模式下选中的预设赛道 ID（来自代码内 PRESET_TRACKS） */
  trackPresetId: string;
  /** 比赛圈数（1 / 3 / 5），默认 1 */
  lapCount: LapCount;
}
