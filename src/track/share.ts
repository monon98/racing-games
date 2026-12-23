import { TRACK_VERSION } from '../config';
import type { TrackMeta } from '../types';

/** 分享链接承载的赛道身份：预设只带 presetId，自定义/导入带 模式+种子+数据版本 */
export type SharedTrack =
  | { mode: 'preset'; presetId: string }
  | { mode: 'simple' | 'complex'; seed: number; version: number };

/**
 * 构造分享查询串（不含 `#/start?`）：
 * - 预设：`preset=<presetId>`
 * - 自定义：`mode=<simple|complex>&seed=<seed>&v=<version>`
 * 无有效身份（例如没有 presetId 的预设包）返回 null。
 */
export function buildShareQuery(meta: Pick<TrackMeta, 'mode' | 'presetId' | 'seed' | 'version'>): string | null {
  if (meta.mode === 'preset') {
    if (!meta.presetId) return null;
    return `preset=${encodeURIComponent(meta.presetId)}`;
  }
  // 编辑器赛道按中心线保存、不能由种子重建，改用 GLB 文件分享
  if (meta.mode === 'editor') return null;
  return `mode=${meta.mode}&seed=${meta.seed}&v=${meta.version}`;
}

/**
 * 解析 hash 中的分享查询串；缺少必要参数或参数非法时返回 null。
 * `v` 缺省时按当前 TRACK_VERSION 处理，由调用方决定是否接受版本不一致的自定义链接。
 */
export function parseShareQuery(hash: string): SharedTrack | null {
  const q = hash.indexOf('?');
  if (q < 0) return null;
  const params = new URLSearchParams(hash.slice(q + 1));
  const presetId = params.get('preset');
  if (presetId) return { mode: 'preset', presetId };
  const mode = params.get('mode');
  if (mode !== 'simple' && mode !== 'complex') return null;
  const seedRaw = params.get('seed');
  if (seedRaw === null || seedRaw.trim() === '') return null;
  const seed = Number(seedRaw);
  if (!Number.isSafeInteger(seed) || seed < 0) return null;
  const versionRaw = params.get('v');
  const version = versionRaw === null ? TRACK_VERSION : Number(versionRaw);
  if (!Number.isSafeInteger(version) || version < 0) return null;
  return { mode, seed, version };
}

/** 完整分享 URL：`${origin}${baseUrl}#/start?<query>`；无有效身份返回 null */
export function buildShareUrl(
  meta: Pick<TrackMeta, 'mode' | 'presetId' | 'seed' | 'version'>,
  origin: string,
  baseUrl: string,
): string | null {
  const query = buildShareQuery(meta);
  if (!query) return null;
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${origin}${base}#/start?${query}`;
}
