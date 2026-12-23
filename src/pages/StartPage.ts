import * as THREE from 'three';
import { LAP_COUNT_OPTIONS, TRACK_VERSION } from '../config';
import {
  getLeaderboard,
  listLibraryTracks,
  loadActiveTrack,
  migrateLeaderboard,
  replaceActiveTrack,
  saveLibraryTrack,
} from '../storage/db';
import { loadSettings, saveCarColor, saveLapCount, savePlayerName, saveTrackMode, saveTrackPreset } from '../storage/settings';
import { trackLeaderboardKey } from '../storage/trackKey';
import { buildTrack, generateCenterlinePoints } from '../track/generator';
import { PRESET_TRACKS, getPresetTrack } from '../track/presets';
import { listLocalPresets, loadLocalPresetTrack, type LocalPresetInfo } from '../track/localPresets';
import { downloadBlob, exportTrackToBlob, importTrackFromFile } from '../track/gltf';
import { buildShareUrl, parseShareQuery } from '../track/share';
import type { BuiltTrack } from '../track/generator';
import { TrackPreview } from '../ui/TrackPreview';
import { showConfirmDialog } from '../ui/confirmDialog';
import type { LapCount, LeaderboardEntry, TrackMode, TrackPackage } from '../types';
import { fmtTime } from '../utils/format';
import { randomPlayerName, randomSeed } from '../utils/random';

const MODE_LABEL: Record<TrackMode, string> = {
  preset: '预设',
  simple: '简单',
  complex: '复杂',
  editor: '编辑器',
};

export function mountStartPage(root: HTMLElement): () => void {
  root.innerHTML = `
    <div id="preview-background" class="preview-background"></div>
    <div class="page-overlay"></div>
    <div class="page start-page">
      <header class="start-header">
        <h1>极速赛道 Racing</h1>
        <p>three.js 代码生成 · 多圈计时赛</p>
      </header>
      <div class="start-grid">
        <section class="panel">
          <h2>开始游戏</h2>
          <label class="field">
            <span>玩家名称</span>
            <input id="player-name" type="text" maxlength="12" placeholder="请输入名称" />
          </label>
          <label class="field">
            <span>汽车颜色</span>
            <input id="car-color" type="color" />
          </label>
          <label class="field">
            <span>圈数</span>
            <select id="lap-count"></select>
          </label>
          <button id="btn-start" class="btn btn-primary">开始游戏</button>
        </section>

        <section class="panel">
          <h2>当前赛道</h2>
          <div id="track-info" class="track-info">加载中…</div>
          <label class="field">
            <span>赛道模式</span>
            <select id="track-mode">
              <option value="preset">预设赛道（固定布局）</option>
              <option value="simple">自定义 · 简单</option>
              <option value="complex">自定义 · 复杂</option>
            </select>
          </label>
          <label class="field" id="preset-field">
            <span>预设赛道（立即生效）</span>
            <select id="track-preset"></select>
          </label>
          <label class="field" id="library-field">
            <span>赛道库（已保存的自定义/导入赛道）</span>
            <select id="track-library"></select>
          </label>
          <div class="track-actions">
            <button id="btn-regenerate" class="btn" hidden>重新生成赛道</button>
            <button id="btn-preview" class="btn">赛道 / 赛车预览</button>
            <button id="btn-editor" class="btn">赛道编辑器</button>
            <button id="btn-share" class="btn">复制分享链接</button>
            <button id="btn-export" class="btn">导出赛道</button>
            <button id="btn-import" class="btn">导入赛道</button>
            <input id="file-import" type="file" accept=".glb,.gltf" hidden />
          </div>
          <p class="hint">切换赛道不会清除已有成绩；自定义与导入赛道自动保存到赛道库（最多 30 条）</p>
        </section>

        <section class="panel">
          <h2 id="leaderboard-title">排行榜（当前赛道）</h2>
          <div id="leaderboard" class="leaderboard">加载中…</div>
        </section>
      </div>
      <footer class="start-footer">
        来源：<a href="https://github.com/monon98/racing-games" target="_blank" rel="noreferrer">github.com/monon98/racing-games</a>
      </footer>
      <div id="toast" class="toast hidden"></div>
    </div>
  `;

  const nameInput = root.querySelector<HTMLInputElement>('#player-name')!;
  const colorInput = root.querySelector<HTMLInputElement>('#car-color')!;
  const lapSelect = root.querySelector<HTMLSelectElement>('#lap-count')!;
  const modeSelect = root.querySelector<HTMLSelectElement>('#track-mode')!;
  const presetSelect = root.querySelector<HTMLSelectElement>('#track-preset')!;
  const presetField = root.querySelector<HTMLLabelElement>('#preset-field')!;
  const librarySelect = root.querySelector<HTMLSelectElement>('#track-library')!;
  const libraryField = root.querySelector<HTMLLabelElement>('#library-field')!;
  const trackInfo = root.querySelector<HTMLElement>('#track-info')!;
  const leaderboardTitleEl = root.querySelector<HTMLElement>('#leaderboard-title')!;
  const leaderboardEl = root.querySelector<HTMLElement>('#leaderboard')!;
  const toastEl = root.querySelector<HTMLElement>('#toast')!;
  const fileInput = root.querySelector<HTMLInputElement>('#file-import')!;
  const previewContainer = root.querySelector<HTMLElement>('#preview-background')!;

  let current: TrackPackage | null = null;
  let currentBuilt: BuiltTrack | null = null;
  let library: TrackPackage[] = [];
  let preview: TrackPreview | null = null;
  let toastTimer = 0;

  function toast(msg: string): void {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.add('hidden'), 2600);
  }

  /** 根据设置当前选择的模式/预设生成新赛道包；preset 用固定 seed 使环境稳定，自定义可用 seedOverride 按分享种子重建 */
  async function createNewTrack(mode: TrackMode, presetId?: string, seedOverride?: number): Promise<TrackPackage> {
    const preset = mode === 'preset' ? getPresetTrack(presetId) : null;
    const meta = {
      id: crypto.randomUUID(),
      mode,
      presetId: preset ? preset.id : null,
      seed: preset ? preset.seed : (seedOverride ?? randomSeed()),
      createdAt: Date.now(),
      version: TRACK_VERSION,
    };
    const points = generateCenterlinePoints(meta);
    const built = buildTrack(meta, points);
    const glb = await exportTrackToBlob(built);
    return {
      meta,
      centerline: points.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      glb,
    };
  }

  /** 本地存档不可用时的临时赛道：内置首个预设，在内存中构建，不写入 IndexedDB */
  function buildFallbackTrack(): { pkg: TrackPackage; built: BuiltTrack } {
    const preset = PRESET_TRACKS[0];
    const meta = {
      id: crypto.randomUUID(),
      mode: 'preset' as const,
      presetId: preset.id,
      seed: preset.seed,
      createdAt: Date.now(),
      version: TRACK_VERSION,
    };
    const points = generateCenterlinePoints(meta);
    const built = buildTrack(meta, points);
    return {
      pkg: { meta, centerline: points.map((p) => ({ x: p.x, y: p.y, z: p.z })), glb: null },
      built,
    };
  }

  /** 本地 GLB 预设清单（public/presets/，可为空） */
  let localPresets: LocalPresetInfo[] = [];

  function libraryLabel(pkg: TrackPackage): string {
    const m = pkg.meta;
    if (m.mode === 'editor') return `编辑器赛道 · 种子 ${m.seed}`;
    return `自定义 · ${MODE_LABEL[m.mode]} · 种子 ${m.seed}`;
  }

  /** 赛道库下拉：仅列已保存的自定义/导入赛道；当前为其中一项时选中它 */
  function renderLibrarySelect(): void {
    librarySelect.innerHTML = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = library.length ? '选择已保存的赛道…' : '暂无已保存的自定义赛道';
    librarySelect.appendChild(placeholder);
    for (const pkg of library) {
      const opt = document.createElement('option');
      opt.value = trackLeaderboardKey(pkg.meta);
      opt.textContent = libraryLabel(pkg);
      librarySelect.appendChild(opt);
    }
    const currentKey = current && current.meta.mode !== 'preset' ? trackLeaderboardKey(current.meta) : '';
    librarySelect.value = library.some((p) => trackLeaderboardKey(p.meta) === currentKey) ? currentKey : '';
    librarySelect.disabled = library.length === 0;
    libraryField.hidden = library.length === 0;
  }

  /** 预设下拉同步：内置 + 本地（data-local），并校准存档 ID（不在列表时回落第一个内置） */
  function syncPresetSelect(): void {
    presetSelect.querySelectorAll('option[data-local]').forEach((o) => o.remove());
    for (const info of localPresets) {
      const opt = document.createElement('option');
      opt.value = info.id;
      opt.dataset.local = '1';
      opt.textContent = `本地预设 · ${info.fileName}`;
      presetSelect.appendChild(opt);
    }
    const wanted = loadSettings().trackPresetId;
    const hasWanted =
      PRESET_TRACKS.some((p) => p.id === wanted) || localPresets.some((p) => p.id === wanted);
    if (!hasWanted) {
      presetSelect.value = PRESET_TRACKS[0].id;
      if (modeSelect.value === 'preset') saveTrackPreset(presetSelect.value);
    } else if (presetSelect.value !== wanted) {
      presetSelect.value = wanted;
    }
    if (current?.meta.presetId?.startsWith('local-') && localPresets.some((p) => p.id === current!.meta.presetId)) {
      presetSelect.value = current.meta.presetId;
    }
  }

  async function refreshTrack(): Promise<void> {
    localPresets = [];
    try {
      localPresets = await listLocalPresets();
    } catch {
      // 本地预设清单读取失败不阻塞页面
    }
    library = [];
    try {
      library = await listLibraryTracks();
    } catch {
      // 赛道库读取失败不阻塞页面
    }

    let built: BuiltTrack | null = null;
    let temporary = false;
    try {
      current = (await loadActiveTrack()) ?? null;
      if (!current) {
        const settings = loadSettings();
        current = await createNewTrack(settings.trackMode, settings.trackPresetId);
        await replaceActiveTrack(current);
      }
      built = buildTrack(current.meta, current.centerline.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
    } catch {
      temporary = true;
    }
    if (temporary || !built || !current) {
      const fallback = buildFallbackTrack();
      current = fallback.pkg;
      built = fallback.built;
      temporary = true;
    }
    currentBuilt = built;
    if (current.meta.mode !== 'preset') {
      try {
        await saveLibraryTrack(current);
        library = await listLibraryTracks();
      } catch {
        // 赛道库写入失败不影响当前赛道
      }
    }
    syncPresetSelect();
    renderLibrarySelect();
    ensurePreview();
    renderTrackInfo();
    await renderLeaderboard();
    if (temporary) toast('本地存档不可用，本次使用临时赛道');
  }

  function ensurePreview(): void {
    if (!currentBuilt) return;
    if (preview) {
      preview.setTrack(currentBuilt);
    } else {
      try {
        preview = new TrackPreview(previewContainer, currentBuilt, loadSettings().carColor);
      } catch {
        previewContainer.innerHTML = '<p class="empty">当前环境不支持 WebGL 预览</p>';
      }
    }
  }

  function renderTrackInfo(): void {
    if (!current) return;
    const m = current.meta;
    const date = new Date(m.createdAt).toLocaleString();
    const modeValue =
      m.mode === 'preset'
        ? m.presetId?.startsWith('local-')
          ? `预设 · 本地(${localPresets.find((p) => p.id === m.presetId)?.fileName ?? '文件'})`
          : `预设 · ${getPresetTrack(m.presetId).name}`
        : MODE_LABEL[m.mode];
    trackInfo.innerHTML = `
      <div class="info-line"><span>模式</span><b>${modeValue}</b></div>
      <div class="info-line"><span>种子</span><b>${m.seed}</b></div>
      <div class="info-line"><span>创建时间</span><b>${date}</b></div>
      <div class="info-line"><span>数据版本</span><b>v${m.version}</b></div>
    `;
  }

  async function renderLeaderboard(): Promise<void> {
    const laps = selectedLaps();
    leaderboardTitleEl.textContent = laps > 1 ? `排行榜（当前赛道 · ${laps} 圈）` : '排行榜（当前赛道）';
    if (!current) {
      leaderboardEl.textContent = '暂无赛道';
      return;
    }
    let entries: LeaderboardEntry[];
    try {
      const key = trackLeaderboardKey(current.meta, laps);
      // 旧的随机 id 榜始终并入基础（单圈）键；随后按当前圈数键读取
      await migrateLeaderboard(current.meta.id, trackLeaderboardKey(current.meta));
      entries = await getLeaderboard(key);
    } catch {
      leaderboardEl.textContent = '本地存档不可用，排行榜暂时无法读取';
      return;
    }
    if (entries.length === 0) {
      leaderboardEl.innerHTML = '<p class="empty">暂无记录，快去跑一圈吧</p>';
      return;
    }
    const rows = entries
      .map(
        (e, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${escapeHtml(e.playerName)}</td>
          <td>${fmtTime(e.lapTimeMs)}</td>
          <td>${new Date(e.date).toLocaleDateString()}</td>
        </tr>`,
      )
      .join('');
    leaderboardEl.innerHTML = `
      <table class="leaderboard-table">
        <thead><tr><th>#</th><th>玩家</th><th>用时</th><th>日期</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function escapeHtml(s: string): string {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
  }

  /** 当前选择的圈数（只接受 1/3/5，非法回退单圈） */
  function selectedLaps(): LapCount {
    const value = Number(lapSelect.value);
    return value === 3 || value === 5 ? value : 1;
  }

  /** 通用激活流程：覆盖活动赛道 → 刷新页面 UI；排行榜按赛道身份保留，自定义/导入赛道同步入赛道库 */
  async function applyTrack(
    raw: TrackPackage,
    trackDesc: string,
    opts: { keepMeta?: boolean; toastText?: string } = {},
  ): Promise<boolean> {
    const pkg: TrackPackage = opts.keepMeta
      ? raw
      : {
          meta: { ...raw.meta, id: crypto.randomUUID(), createdAt: Date.now() },
          centerline: raw.centerline,
          glb: raw.glb,
        };
    try {
      await replaceActiveTrack(pkg);
    } catch {
      toast('保存赛道失败：本地存档不可用，已保留当前赛道');
      return false;
    }
    current = pkg;
    currentBuilt = buildTrack(pkg.meta, pkg.centerline.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
    if (pkg.meta.mode !== 'preset') {
      try {
        await saveLibraryTrack(pkg);
        library = await listLibraryTracks();
      } catch {
        // 赛道库写入失败不影响当前赛道
      }
    }
    renderLibrarySelect();
    ensurePreview();
    renderTrackInfo();
    await renderLeaderboard();
    toast(opts.toastText ?? `已切换到${trackDesc}`);
    return true;
  }

  /** 描述目标赛道（预设 / 本地预设 / 自定义） */
  function trackDescFor(mode: TrackMode, presetId?: string): string {
    const local = presetId?.startsWith('local-') ? localPresets.find((p) => p.id === presetId) : undefined;
    const preset = mode === 'preset' ? getPresetTrack(presetId) : null;
    return local
      ? `本地预设「${local.fileName}」`
      : preset
        ? `预设赛道「${preset.name}」`
        : `“${MODE_LABEL[mode]}”模式的自定义赛道`;
  }

  /** 下拉回退到当前赛道对应的预设，并同步存档 */
  function rollbackPresetSelect(): void {
    const back = current?.meta.presetId ?? PRESET_TRACKS[0].id;
    presetSelect.value = back;
    saveTrackPreset(back);
  }

  /** 激活所选预设：立即生效（排行榜按预设身份保留，无需清榜确认） */
  async function activatePreset(presetId: string): Promise<void> {
    if (current?.meta.mode === 'preset' && current.meta.presetId === presetId) {
      toast('当前已在用该预设赛道');
      return;
    }
    const trackDesc = trackDescFor('preset', presetId);
    try {
      const local = localPresets.find((p) => p.id === presetId);
      // 本地 GLB 预设：从 public/presets 读取并解析；内置预设：控制点生成
      const applied = await applyTrack(
        local ? await loadLocalPresetTrack(local) : await createNewTrack('preset', presetId),
        trackDesc,
      );
      if (!applied) rollbackPresetSelect();
    } catch {
      toast('本地预设加载失败，请确认 public/presets 内为本游戏导出的赛道文件');
      rollbackPresetSelect();
    }
  }

  /** 自定义模式：确认后重新生成（重新生成按钮仅在自定义模式显示） */
  async function regenerate(mode: TrackMode): Promise<void> {
    const trackDesc = trackDescFor(mode);
    const ok = await showConfirmDialog({
      title: '重新生成赛道',
      message: `将生成并切换到新的${trackDesc}；当前赛道与已有成绩会保留在赛道库。是否继续？`,
      confirmText: '重新生成',
    });
    if (!ok) return;
    try {
      await applyTrack(await createNewTrack(mode), trackDesc);
    } catch {
      toast('生成赛道失败，请重试');
    }
  }

  /** 打开 `#/start?...` 分享链接：按预设 ID 或 模式+种子+版本 载入对应赛道，并清理地址栏查询串 */
  async function handleSharedTrack(): Promise<void> {
    const shared = parseShareQuery(window.location.hash);
    if (!shared) return;
    const clearShareQuery = (): void => {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/start`);
    };
    try {
      if (shared.mode === 'preset') {
        const builtin = PRESET_TRACKS.find((p) => p.id === shared.presetId);
        const local = localPresets.find((p) => p.id === shared.presetId);
        if (!builtin && !local) {
          clearShareQuery();
          toast('分享的预设赛道不可用（可能缺少本地预设文件）');
          return;
        }
        if (current?.meta.mode === 'preset' && current.meta.presetId === shared.presetId) {
          clearShareQuery();
          toast('当前已在分享的赛道上');
          return;
        }
        const pkg = local ? await loadLocalPresetTrack(local) : await createNewTrack('preset', shared.presetId);
        const desc = local ? `本地预设「${local.fileName}」` : `预设赛道「${builtin!.name}」`;
        await applyTrack(pkg, `分享的${desc}`, { toastText: `已载入分享的${desc}` });
        clearShareQuery();
        return;
      }
      if (shared.version !== TRACK_VERSION) {
        clearShareQuery();
        toast(`分享赛道的数据版本 v${shared.version} 与当前版本 v${TRACK_VERSION} 不一致，无法载入`);
        return;
      }
      if (
        current &&
        current.meta.mode === shared.mode &&
        current.meta.seed === shared.seed &&
        current.meta.version === TRACK_VERSION
      ) {
        clearShareQuery();
        toast('当前已在分享的赛道上');
        return;
      }
      const pkg = await createNewTrack(shared.mode, undefined, shared.seed);
      const desc = `“${MODE_LABEL[shared.mode]}”模式的自定义赛道（种子 ${shared.seed}）`;
      await applyTrack(pkg, `分享的${desc}`, { toastText: `已载入分享的${desc}` });
      clearShareQuery();
    } catch {
      clearShareQuery();
      toast('载入分享赛道失败，请检查链接是否完整');
    }
  }

  function init(): void {
    const settings = loadSettings();
    nameInput.value = settings.playerName;
    colorInput.value = settings.carColor;
    for (const count of LAP_COUNT_OPTIONS) {
      const opt = document.createElement('option');
      opt.value = String(count);
      opt.textContent = count === 1 ? '单圈' : `${count} 圈`;
      lapSelect.appendChild(opt);
    }
    lapSelect.value = String(settings.lapCount);
    // 预设下拉由数据驱动生成（后续新增预设自动出现）
    for (const p of PRESET_TRACKS) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.name}（${p.description}）`;
      presetSelect.appendChild(opt);
    }
    modeSelect.value = settings.trackMode;
    presetSelect.value = settings.trackPresetId;
    presetField.hidden = modeSelect.value !== 'preset';

    nameInput.addEventListener('change', () => savePlayerName(nameInput.value.trim()));
    colorInput.addEventListener('input', () => {
      saveCarColor(colorInput.value);
      preview?.setColor(colorInput.value);
    });
    lapSelect.addEventListener('change', () => {
      saveLapCount(selectedLaps());
      void renderLeaderboard();
    });
    const regenBtn = root.querySelector<HTMLButtonElement>('#btn-regenerate')!;
    regenBtn.hidden = modeSelect.value === 'preset';
    modeSelect.addEventListener('change', () => {
      const nextMode = modeSelect.value as TrackMode;
      saveTrackMode(nextMode);
      presetField.hidden = nextMode !== 'preset';
      // 预设布局固定，无“重新生成”概念；切到预设模式时按当前下拉立即生效
      regenBtn.hidden = nextMode === 'preset';
      if (nextMode === 'preset') void activatePreset(presetSelect.value);
    });
    presetSelect.addEventListener('change', () => {
      saveTrackPreset(presetSelect.value);
      if (modeSelect.value === 'preset') void activatePreset(presetSelect.value);
    });
    librarySelect.addEventListener('change', () => {
      const key = librarySelect.value;
      if (!key) return;
      const pkg = library.find((p) => trackLeaderboardKey(p.meta) === key);
      if (!pkg) return;
      if (current && trackLeaderboardKey(current.meta) === key) {
        toast('当前已在该赛道');
        return;
      }
      void (async () => {
        const applied = await applyTrack(pkg, libraryLabel(pkg), { keepMeta: true });
        if (!applied) renderLibrarySelect();
      })();
    });

    document.querySelector('#btn-start')!.addEventListener('click', () => {
      const name = nameInput.value.trim();
      if (!name) {
        const defaultName = randomPlayerName();
        nameInput.value = defaultName;
        savePlayerName(defaultName);
        toast(`玩家名称为空，已使用默认名称「${defaultName}」`);
      }
      window.location.hash = '#/game';
    });

    document.querySelector('#btn-preview')!.addEventListener('click', () => {
      window.location.hash = '#/preview';
    });

    document.querySelector('#btn-editor')!.addEventListener('click', () => {
      window.location.hash = '#/editor';
    });

    document.querySelector('#btn-share')!.addEventListener('click', () => {
      if (!current) {
        toast('暂无赛道可分享');
        return;
      }
      const url = buildShareUrl(current.meta, window.location.origin, import.meta.env.BASE_URL);
      if (!url) {
        toast('该赛道暂不支持链接分享，请使用“导出赛道”发送 GLB 文件');
        return;
      }
      void (async () => {
        try {
          await navigator.clipboard.writeText(url);
          toast('分享链接已复制到剪贴板');
        } catch {
          window.prompt('请手动复制分享链接：', url);
        }
      })();
    });

    regenBtn!.addEventListener('click', () => {
      void regenerate(modeSelect.value as TrackMode);
    });

    document.querySelector('#btn-export')!.addEventListener('click', () => {
      void (async () => {
        if (!current) {
          toast('暂无赛道可导出');
          return;
        }
        const points = current.centerline.map((p) => new THREE.Vector3(p.x, p.y, p.z));
        const built = buildTrack(current.meta, points);
        const blob = await exportTrackToBlob(built);
        downloadBlob(blob, `racing-track-${current.meta.seed}.glb`);
        toast('赛道已导出');
      })();
    });

    document.querySelector('#btn-import')!.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;
      void (async () => {
        try {
          const pkg = await importTrackFromFile(file);
          await applyTrack(pkg, '导入赛道', { keepMeta: true, toastText: '赛道导入成功' });
        } catch (err) {
          toast(err instanceof Error ? err.message : '导入失败');
        }
      })();
    });
  }

  void refreshTrack()
    .then(() => handleSharedTrack())
    .catch(() => toast('赛道加载失败，请刷新重试'));
  init();

  return () => {
    preview?.dispose();
    preview = null;
    root.innerHTML = '';
  };
}
