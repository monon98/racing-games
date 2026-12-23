import * as THREE from 'three';
import { TRACK_VERSION } from '../config';
import { disposeObject3D } from '../render/dispose';
import { replaceActiveTrack, saveLibraryTrack } from '../storage/db';
import {
  defaultEditorControls,
  EDITOR_MIN_POINTS,
  planarLoopLength,
  sampleEditorCenterline,
  validateEditorControls,
  type EditorControl,
} from '../track/editorTrack';
import { buildTrack } from '../track/generator';
import type { TrackMeta, TrackPackage } from '../types';
import { randomSeed } from '../utils/random';

const CANVAS_W = 900;
const CANVAS_H = 680;
/** 画布可编辑的世界范围（XZ，单位 m） */
const HALF_X = 320;
const HALF_Z = 240;
const SCALE = Math.min(CANVAS_W / (HALF_X * 2), CANVAS_H / (HALF_Z * 2));
const CENTER_X = CANVAS_W / 2;
const CENTER_Y = CANVAS_H / 2;
const POINT_HIT_RADIUS = 12;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** 赛道编辑器页：在 2D 画布上增删/拖动控制点，生成 Catmull-Rom 闭环并保存到赛道库 */
export function mountEditorPage(root: HTMLElement): () => void {
  const container = document.createElement('div');
  container.className = 'editor-page';
  container.innerHTML = `
    <div class="editor-toolbar">
      <button id="editor-back" class="btn">返回首页</button>
      <button id="editor-clear" class="btn">清空</button>
      <button id="editor-default" class="btn">恢复示例</button>
      <button id="editor-save" class="btn btn-primary">保存为当前赛道</button>
      <button id="editor-save-preview" class="btn">保存并预览</button>
      <span class="editor-title">赛道编辑器</span>
    </div>
    <div class="editor-body">
      <canvas id="editor-canvas" class="editor-canvas" width="${CANVAS_W}" height="${CANVAS_H}"></canvas>
      <aside class="editor-panel">
        <h2>控制点</h2>
        <p class="editor-help">
          点击空白处追加控制点；拖动控制点调整形状；右键或选中后按 Delete / Backspace 删除（至少保留 ${EDITOR_MIN_POINTS} 个）。
          第 1 个控制点为起终点，赛道按 Catmull-Rom 光滑闭环生成，仅支持平地。
        </p>
        <div class="editor-stat">控制点：<b id="editor-count">0</b></div>
        <div class="editor-stat">预计长度：<b id="editor-length">--</b></div>
        <div id="editor-status" class="editor-status"></div>
      </aside>
    </div>
  `;
  root.appendChild(container);

  const canvas = container.querySelector<HTMLCanvasElement>('#editor-canvas')!;
  const ctx = canvas.getContext('2d')!;
  const countEl = container.querySelector<HTMLElement>('#editor-count')!;
  const lengthEl = container.querySelector<HTMLElement>('#editor-length')!;
  const statusEl = container.querySelector<HTMLElement>('#editor-status')!;

  let controls: EditorControl[] = defaultEditorControls();
  let selected = -1;
  let dragIndex = -1;
  let saving = false;

  function toCanvas(p: EditorControl): { x: number; y: number } {
    return { x: CENTER_X + p.x * SCALE, y: CENTER_Y + p.z * SCALE };
  }

  function toWorld(px: number, py: number): EditorControl {
    return {
      x: clamp((px - CENTER_X) / SCALE, -HALF_X + 8, HALF_X - 8),
      z: clamp((py - CENTER_Y) / SCALE, -HALF_Z + 8, HALF_Z - 8),
    };
  }

  function setStatus(text: string, kind: 'ok' | 'error' | ''): void {
    statusEl.textContent = text;
    statusEl.className = kind ? `editor-status ${kind}` : 'editor-status';
  }

  function draw(): void {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#0f141a';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 40m 网格
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = -HALF_X; gx <= HALF_X; gx += 40) {
      const x = CENTER_X + gx * SCALE;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_H);
    }
    for (let gz = -HALF_Z; gz <= HALF_Z; gz += 40) {
      const y = CENTER_Y + gz * SCALE;
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
    }
    ctx.stroke();

    if (controls.length >= 3) {
      const curve = new THREE.CatmullRomCurve3(
        controls.map((c) => new THREE.Vector3(c.x, 0, c.z)),
        true,
        'catmullrom',
        0.6,
      );
      const pts = curve.getPoints(360);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      // 路面示意带
      ctx.strokeStyle = '#3a3f47';
      ctx.lineWidth = 14;
      ctx.beginPath();
      pts.forEach((p, i) => {
        const c = toCanvas({ x: p.x, z: p.z });
        if (i === 0) ctx.moveTo(c.x, c.y);
        else ctx.lineTo(c.x, c.y);
      });
      ctx.closePath();
      ctx.stroke();
      // 中心线
      ctx.strokeStyle = 'rgba(255, 213, 74, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 控制多边形
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(154, 164, 176, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    controls.forEach((p, i) => {
      const c = toCanvas(p);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    if (controls.length > 2) ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    // 控制点与序号
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    controls.forEach((p, i) => {
      const c = toCanvas(p);
      ctx.beginPath();
      ctx.arc(c.x, c.y, i === 0 ? 9 : 7, 0, Math.PI * 2);
      ctx.fillStyle = i === selected ? '#ffd54a' : i === 0 ? '#7ee787' : '#e8eaed';
      ctx.fill();
      ctx.strokeStyle = '#0f141a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#9aa4b0';
      ctx.fillText(String(i + 1), c.x, c.y - 12);
    });
  }

  function refreshStats(): void {
    countEl.textContent = String(controls.length);
    let length = 0;
    if (controls.length >= EDITOR_MIN_POINTS) {
      length = planarLoopLength(sampleEditorCenterline(controls));
    }
    lengthEl.textContent = length > 0 ? `${Math.round(length)} m` : '--';
    const check = validateEditorControls(controls);
    if (check.ok) setStatus(`布局有效 · ${Math.round(check.length)} m`, 'ok');
    else setStatus(check.reason, 'error');
  }

  function hitPoint(px: number, py: number): number {
    for (let i = controls.length - 1; i >= 0; i--) {
      const c = toCanvas(controls[i]);
      if (Math.hypot(c.x - px, c.y - py) <= POINT_HIT_RADIUS) return i;
    }
    return -1;
  }

  function pointerPos(e: PointerEvent): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }

  function removePoint(index: number): void {
    if (index < 0 || index >= controls.length) return;
    if (controls.length <= EDITOR_MIN_POINTS) {
      setStatus(`至少保留 ${EDITOR_MIN_POINTS} 个控制点`, 'error');
      return;
    }
    controls.splice(index, 1);
    selected = -1;
    draw();
    refreshStats();
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const pos = pointerPos(e);
    const hit = hitPoint(pos.x, pos.y);
    if (hit >= 0) {
      selected = hit;
      dragIndex = hit;
    } else {
      controls.push(toWorld(pos.x, pos.y));
      selected = controls.length - 1;
      dragIndex = selected;
    }
    canvas.setPointerCapture(e.pointerId);
    draw();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (dragIndex < 0 || dragIndex >= controls.length) return;
    const pos = pointerPos(e);
    controls[dragIndex] = toWorld(pos.x, pos.y);
    draw();
  });

  const endDrag = (e: PointerEvent): void => {
    if (dragIndex < 0) return;
    dragIndex = -1;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    refreshStats();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const pos = pointerPos(e);
    const hit = hitPoint(pos.x, pos.y);
    if (hit >= 0) removePoint(hit);
  });

  const onKeyDown = (e: KeyboardEvent): void => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && selected >= 0) {
      e.preventDefault();
      removePoint(selected);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  container.querySelector('#editor-back')!.addEventListener('click', () => {
    window.location.hash = '#/start';
  });
  container.querySelector('#editor-clear')!.addEventListener('click', () => {
    controls = [];
    selected = -1;
    dragIndex = -1;
    draw();
    refreshStats();
  });
  container.querySelector('#editor-default')!.addEventListener('click', () => {
    controls = defaultEditorControls();
    selected = -1;
    dragIndex = -1;
    draw();
    refreshStats();
  });

  async function saveTrack(goPreview: boolean): Promise<void> {
    if (saving) return;
    const check = validateEditorControls(controls);
    if (!check.ok) {
      setStatus(check.reason, 'error');
      return;
    }
    saving = true;
    const points = sampleEditorCenterline(controls);
    const meta: TrackMeta = {
      id: crypto.randomUUID(),
      mode: 'editor',
      presetId: null,
      seed: randomSeed(),
      createdAt: Date.now(),
      version: TRACK_VERSION,
    };
    const pkg: TrackPackage = {
      meta,
      centerline: points.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      glb: null,
    };
    try {
      const built = buildTrack(meta, points);
      disposeObject3D(built.group);
      await replaceActiveTrack(pkg);
    } catch {
      saving = false;
      setStatus('保存失败：赛道无法构建或本地存档不可用', 'error');
      return;
    }
    let librarySaved = true;
    try {
      await saveLibraryTrack(pkg);
    } catch {
      librarySaved = false;
    }
    saving = false;
    if (goPreview) {
      window.location.hash = '#/preview';
      return;
    }
    if (librarySaved) setStatus('已保存到赛道库并设为当前赛道', 'ok');
    else setStatus('已设为当前赛道，但写入赛道库失败（刷新后可能丢失）', 'error');
  }

  container.querySelector('#editor-save')!.addEventListener('click', () => {
    void saveTrack(false);
  });
  container.querySelector('#editor-save-preview')!.addEventListener('click', () => {
    void saveTrack(true);
  });

  draw();
  refreshStats();

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    root.removeChild(container);
  };
}
