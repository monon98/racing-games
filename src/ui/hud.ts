import { fmtTime } from '../utils/format';

export interface HudData {
  speedKmh: number;
  elapsedMs: number;
  timePenaltyMs: number;
  distancePenaltyM: number;
  drift: boolean;
  /** 当前玩家的个人最好成绩（毫秒）；无记录或尚未加载时为空 */
  personalBestMs?: number;
  /** 当前圈（1 起，多圈时 HUD 显示“圈数”） */
  currentLap: number;
  /** 总圈数（>1 时显示圈数/最快圈行） */
  totalLaps: number;
  /** 已完成各圈中的最快圈用时；尚无完成圈时为空 */
  bestLapMs?: number;
}

export interface HudResult {
  lapTimeMs: number;
  timePenaltyMs: number;
  distancePenaltyM: number;
  /** 排行榜是否写入成功 */
  saved: boolean;
  /** 合并后完整榜单中的名次（1 起；未保存时为 0） */
  rank: number;
  /** 当前榜单人数（上限 LEADERBOARD_SIZE）；未保存时为 0 */
  total: number;
  /** 是否刷新个人最好成绩（首个成绩不算） */
  isNewBest: boolean;
  /** 本次之前的榜内最好成绩；首个成绩时为空 */
  previousBestMs?: number;
  /** 本次成绩圈数（>1 时结算标题为“N 圈完成”并显示最快圈） */
  laps?: number;
  bestLapMs?: number;
}

export interface HudRefs {
  minimap: HTMLCanvasElement;
  update(data: HudData): void;
  showPause(paused: boolean): void;
  showWrongWay(active: boolean): void;
  showResult(result: HudResult): void;
  onBack(cb: () => void): void;
  onRestart(cb: () => void): void;
  onToggleMute(cb: () => void): void;
  setMuteIcon(muted: boolean): void;
}

export function createHUD(container: HTMLElement): HudRefs {
  container.insertAdjacentHTML(
    'beforeend',
    `
    <div class="hud">
      <div class="hud-panel hud-top-left">
        <div class="hud-row"><span class="hud-label">速度</span><span id="hud-speed">0 km/h</span></div>
        <div class="hud-row"><span class="hud-label">用时</span><span id="hud-time">00:00.00</span></div>
        <div id="hud-lap-row" class="hud-row hidden"><span class="hud-label">圈数</span><span id="hud-lap">1 / 1</span></div>
        <div id="hud-best-lap-row" class="hud-row hidden"><span class="hud-label">最快圈</span><span id="hud-bestlap">--</span></div>
        <div class="hud-row"><span class="hud-label">个人最佳</span><span id="hud-best">--</span></div>
        <div class="hud-row hud-penalty"><span class="hud-label">惩罚</span><span id="hud-penalty">+0s</span></div>
        <div id="hud-wrongway" class="hud-wrongway hidden">逆行中，请调头！</div>
        <div id="hud-drift" class="hud-drift hidden">漂移失控中，松开转向恢复</div>
      </div>
      <button id="hud-back" class="btn hud-back">返回首页</button>
      <button id="hud-audio" class="btn hud-audio">🔊</button>
      <canvas id="hud-minimap" class="hud-minimap" width="230" height="230"></canvas>
      <div class="hud-hint">WASD / 方向键 驾驶　·　空格 暂停</div>
      <div id="pause-overlay" class="hud-overlay hidden">
        <div class="overlay-box"><h2>已暂停</h2><p>按 空格 继续</p></div>
      </div>
      <div id="result-overlay" class="hud-overlay hidden">
        <div class="overlay-box">
          <h2 id="result-title">单圈完成</h2>
          <p class="result-time" id="result-time">00:00.00</p>
          <p id="result-laps" class="result-laps hidden"></p>
          <p id="result-rank" class="result-rank"></p>
          <p id="result-best" class="result-best"></p>
          <p id="result-penalty" class="result-penalty"></p>
          <div class="overlay-actions">
            <button id="result-restart" class="btn">再来一局</button>
            <button id="result-back" class="btn">返回首页</button>
          </div>
        </div>
      </div>
    </div>
    `,
  );

  const speedEl = container.querySelector<HTMLElement>('#hud-speed')!;
  const timeEl = container.querySelector<HTMLElement>('#hud-time')!;
  const lapRowEl = container.querySelector<HTMLElement>('#hud-lap-row')!;
  const lapEl = container.querySelector<HTMLElement>('#hud-lap')!;
  const bestLapRowEl = container.querySelector<HTMLElement>('#hud-best-lap-row')!;
  const bestLapEl = container.querySelector<HTMLElement>('#hud-bestlap')!;
  const bestEl = container.querySelector<HTMLElement>('#hud-best')!;
  const penaltyEl = container.querySelector<HTMLElement>('#hud-penalty')!;
  const pauseEl = container.querySelector<HTMLElement>('#pause-overlay')!;
  const wrongWayEl = container.querySelector<HTMLElement>('#hud-wrongway')!;
  const driftEl = container.querySelector<HTMLElement>('#hud-drift')!;
  const resultEl = container.querySelector<HTMLElement>('#result-overlay')!;
  const minimap = container.querySelector<HTMLCanvasElement>('#hud-minimap')!;
  const backBtn = container.querySelector<HTMLButtonElement>('#hud-back')!;
  const audioBtn = container.querySelector<HTMLButtonElement>('#hud-audio')!;
  const resultTitleEl = container.querySelector<HTMLElement>('#result-title')!;
  const resultTimeEl = container.querySelector<HTMLElement>('#result-time')!;
  const resultLapsEl = container.querySelector<HTMLElement>('#result-laps')!;
  const resultRankEl = container.querySelector<HTMLElement>('#result-rank')!;
  const resultBestEl = container.querySelector<HTMLElement>('#result-best')!;
  const resultPenaltyEl = container.querySelector<HTMLElement>('#result-penalty')!;

  let backCb: (() => void) | null = null;
  let restartCb: (() => void) | null = null;
  let muteCb: (() => void) | null = null;

  backBtn.addEventListener('click', () => backCb?.());
  audioBtn.addEventListener('click', () => muteCb?.());
  container.querySelector('#result-back')!.addEventListener('click', () => backCb?.());
  container.querySelector('#result-restart')!.addEventListener('click', () => restartCb?.());

  return {
    minimap,
    update({ speedKmh, elapsedMs, timePenaltyMs, distancePenaltyM, drift, personalBestMs, currentLap, totalLaps, bestLapMs }) {
      speedEl.textContent = `${Math.round(speedKmh)} km/h`;
      timeEl.textContent = fmtTime(elapsedMs);
      bestEl.textContent = personalBestMs === undefined ? '--' : fmtTime(personalBestMs);
      const multi = totalLaps > 1;
      lapRowEl.classList.toggle('hidden', !multi);
      bestLapRowEl.classList.toggle('hidden', !multi || bestLapMs === undefined);
      if (multi) {
        lapEl.textContent = `${currentLap} / ${totalLaps}`;
        bestLapEl.textContent = bestLapMs === undefined ? '--' : fmtTime(bestLapMs);
      }
      const parts: string[] = [];
      if (timePenaltyMs > 0) parts.push(`+${(timePenaltyMs / 1000).toFixed(1)}s`);
      if (distancePenaltyM > 0.5) parts.push(`距离 -${distancePenaltyM.toFixed(1)}m`);
      penaltyEl.textContent = parts.length ? parts.join('  ') : '+0s';
      driftEl.classList.toggle('hidden', !drift);
    },
    showPause(paused) {
      pauseEl.classList.toggle('hidden', !paused);
    },
    showWrongWay(active) {
      wrongWayEl.classList.toggle('hidden', !active);
    },
    showResult(result) {
      const multi = result.laps !== undefined && result.laps > 1;
      resultTitleEl.textContent = multi ? `${result.laps} 圈完成` : '单圈完成';
      if (multi && result.bestLapMs !== undefined) {
        resultLapsEl.textContent = `${result.laps} 圈 · 最快圈 ${fmtTime(result.bestLapMs)}`;
        resultLapsEl.classList.remove('hidden');
      } else {
        resultLapsEl.textContent = '';
        resultLapsEl.classList.add('hidden');
      }
      resultTimeEl.textContent = fmtTime(result.lapTimeMs);
      if (!result.saved) {
        resultRankEl.textContent = '成绩保存失败';
        resultBestEl.textContent = '';
        resultBestEl.classList.add('hidden');
      } else {
        const inBoard = result.rank <= result.total;
        resultRankEl.textContent = inBoard ? `第 ${result.rank} 名` : `未进入前 ${result.total} 名`;
        if (result.isNewBest) {
          resultBestEl.textContent = '新纪录！';
          resultBestEl.classList.remove('hidden');
          resultBestEl.classList.add('is-record');
        } else if (result.previousBestMs === undefined) {
          resultBestEl.textContent = '首个成绩';
          resultBestEl.classList.remove('hidden');
          resultBestEl.classList.remove('is-record');
        } else {
          resultBestEl.textContent = `个人最佳 ${fmtTime(result.previousBestMs)}`;
          resultBestEl.classList.remove('hidden');
          resultBestEl.classList.remove('is-record');
        }
      }
      const parts: string[] = [];
      if (result.timePenaltyMs > 0) parts.push(`时间惩罚 +${(result.timePenaltyMs / 1000).toFixed(1)}s`);
      if (result.distancePenaltyM > 0.5) parts.push(`距离惩罚 -${result.distancePenaltyM.toFixed(1)}m`);
      resultPenaltyEl.textContent = parts.length ? parts.join('　·　') : '无惩罚';
      resultEl.classList.remove('hidden');
    },
    onBack(cb) {
      backCb = cb;
    },
    onRestart(cb) {
      restartCb = cb;
    },
    onToggleMute(cb) {
      muteCb = cb;
    },
    setMuteIcon(muted) {
      audioBtn.textContent = muted ? '🔇' : '🔊';
    },
  };
}
