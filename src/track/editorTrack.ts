import * as THREE from 'three';
import { loopSelfIntersects } from './generator';
import { PRESET_TRACKS } from './presets';

/** 编辑器控制点（XZ 平面，单位 m） */
export interface EditorControl {
  x: number;
  z: number;
}

export const EDITOR_MIN_POINTS = 4;
export const EDITOR_MIN_LENGTH_M = 400;
export const EDITOR_MAX_LENGTH_M = 6000;
export const EDITOR_SAMPLE_SPACING = 1.2;

export type EditorValidation = { ok: true; length: number } | { ok: false; reason: string };

/** 示例布局：直接采用首个官方预设的控制点，便于用户在此基础上修改 */
export function defaultEditorControls(): EditorControl[] {
  return PRESET_TRACKS[0].controls.map(([x, z]) => ({ x, z }));
}

/** XZ 平面闭合折线长度（相邻点距离之和 + 末点回首点） */
export function planarLoopLength(points: readonly { x: number; z: number }[]): number {
  const n = points.length;
  if (n < 2) return 0;
  let total = 0;
  for (let i = 1; i < n; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  }
  total += Math.hypot(points[0].x - points[n - 1].x, points[0].z - points[n - 1].z);
  return total;
}

/**
 * 控制点 → Catmull-Rom 光滑闭环采样点（XZ 平面、y=0，间距约 EDITOR_SAMPLE_SPACING）。
 * 少于 EDITOR_MIN_POINTS 时返回空数组。
 */
export function sampleEditorCenterline(controls: readonly EditorControl[]): THREE.Vector3[] {
  if (controls.length < EDITOR_MIN_POINTS) return [];
  const anchors = controls.map((c) => new THREE.Vector3(c.x, 0, c.z));
  const curve = new THREE.CatmullRomCurve3(anchors, true, 'catmullrom', 0.6);
  const approx = curve.getLength();
  const steps = Math.max(300, Math.round(approx / EDITOR_SAMPLE_SPACING));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < steps; i++) pts.push(curve.getPoint(i / steps));
  return pts;
}

function polygonArea(controls: readonly EditorControl[]): number {
  let sum = 0;
  for (let i = 0; i < controls.length; i++) {
    const a = controls[i];
    const b = controls[(i + 1) % controls.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return Math.abs(sum) / 2;
}

/** 校验编辑器控制点：点数、相邻距离、面积、长度范围与自交 */
export function validateEditorControls(controls: readonly EditorControl[]): EditorValidation {
  if (controls.length < EDITOR_MIN_POINTS) {
    return { ok: false, reason: `至少需要 ${EDITOR_MIN_POINTS} 个控制点` };
  }
  for (let i = 0; i < controls.length; i++) {
    const a = controls[i];
    const b = controls[(i + 1) % controls.length];
    if (Math.hypot(a.x - b.x, a.z - b.z) < 1) {
      return { ok: false, reason: '相邻控制点过近，请拉开距离' };
    }
  }
  if (polygonArea(controls) < 100) {
    return { ok: false, reason: '控制点几乎共线，无法围成赛道' };
  }
  const sampled = sampleEditorCenterline(controls);
  const length = planarLoopLength(sampled);
  if (length < EDITOR_MIN_LENGTH_M) {
    return { ok: false, reason: `赛道过短（${Math.round(length)}m），至少 ${EDITOR_MIN_LENGTH_M}m` };
  }
  if (length > EDITOR_MAX_LENGTH_M) {
    return { ok: false, reason: `赛道过长（${Math.round(length)}m），最多 ${EDITOR_MAX_LENGTH_M}m` };
  }
  // 自交检测在稀疏采样上做，避免超长赛道 O(n²) 过慢
  const stride = Math.max(1, Math.ceil(sampled.length / 2000));
  const check = sampled.filter((_, i) => i % stride === 0);
  if (loopSelfIntersects(check)) {
    return { ok: false, reason: '赛道发生自交，请调整控制点' };
  }
  return { ok: true, length };
}
