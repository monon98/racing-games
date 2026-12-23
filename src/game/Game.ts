import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { AudioSystem } from '../audio/engine';
import { buildCar, type CarVisual } from '../car/createCar';
import {
  FLIP_ANGLE_DEG,
  FLIP_HOLD_MS,
  OFFTRACK_HOLD_MS,
  OFFTRACK_MARGIN,
  TIME_PENALTY_MS,
  WRONG_WAY_HOLD_MS,
} from '../config';
import { CarPhysics, CHASSIS_SPAWN_HEIGHT, type VehicleInput } from '../physics/vehicle';
import { disposeObject3D } from '../render/dispose';
import { SKY_HORIZON, applyColorPipeline, bakeEnvironment, createSkyDome, createSunFollower, type SunFollower } from '../render/lighting';
import { addLeaderboardEntry, getLeaderboard, migrateLeaderboard } from '../storage/db';
import { pickPersonalBestMs } from '../storage/leaderboard';
import { trackLeaderboardKey } from '../storage/trackKey';
import { findSafeSpawnIndex, type BuiltTrack } from '../track/generator';
import { createHUD, type HudRefs } from '../ui/hud';
import { createMinimapRenderer, type MinimapRenderer } from '../ui/minimap';
import { createTouchControls, shouldShowTouchControls, type TouchControls } from '../ui/touchControls';
import { intentFromGamepad, intentFromKeys, mergeIntents, resolveDriveInput } from './input';
import { bestLapMs, isLapComplete, lapDurationMs } from './laps';
import { updateLapProgress } from './lapProgress';
import { respawnDistancePenaltyM } from './penalties';
import { advanceRaceClock, finalLapTimeMs } from './raceClock';
import { isWrongWay } from './wrongWay';

export interface GameOptions {
  playerName: string;
  carColor: string;
  /** 比赛圈数（1/3/5，非法值按 1 圈处理） */
  laps: number;
  onBack: () => void;
  onRestart: () => void;
}

export class Game {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sunFollower: SunFollower;
  private readonly sunFocus = new THREE.Vector3();
  private readonly track: BuiltTrack;
  private readonly car: CarVisual;
  private readonly physics: CarPhysics;
  private readonly hud: HudRefs;
  private readonly touch: TouchControls;
  private readonly minimap: MinimapRenderer;
  private readonly audio = new AudioSystem();
  private readonly opts: GameOptions;
  private readonly totalLaps: number;

  private readonly keys = new Set<string>();
  private paused = false;
  private finished = false;
  private disposed = false;
  /** 上一帧时间戳（performance.now()）；null 表示首帧，dt 取 0 */
  private lastFrameAt: number | null = null;
  /** 运行中的累计用时（不含惩罚，跨圈不清零）；暂停/结算/失焦时冻结 */
  private elapsedMs = 0;
  private timePenaltyMs = 0;
  private distancePenaltyM = 0;
  private flips = 0;
  private lastS = 0;
  private completedDistance = 0;
  private offTrackTimer = 0;
  private flipTimer = 0;
  private wrongWayTime = 0;
  private shake = 0;
  /** 当前圈（1 起） */
  private currentLap = 1;
  /** 本圈开始时的累计运行时钟（ms） */
  private lapStartMs = 0;
  private readonly lapTimesMs: number[] = [];
  private fastestLapMs: number | undefined;
  /** 榜单中当前玩家名的个人最好成绩；加载完成前为 undefined（HUD 显示 “--”） */
  private personalBestMs: number | undefined;
  private readonly flashEl: HTMLDivElement;

  private readonly onKeyDown: (e: KeyboardEvent) => void;
  private readonly onKeyUp: (e: KeyboardEvent) => void;
  private readonly onResize: () => void;
  private readonly onBlur: () => void;
  private readonly onVisibilityChange: () => void;

  constructor(container: HTMLElement, track: BuiltTrack, opts: GameOptions) {
    this.container = container;
    this.track = track;
    this.opts = opts;
    this.totalLaps = Math.max(1, Math.floor(Number.isFinite(opts.laps) ? opts.laps : 1));

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    // 色彩管线：ACES 色调映射 + 曝光；阴影保持 PCF（共享管线与预览页一致）
    applyColorPipeline(this.renderer);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.className = 'game-canvas';

    // 天空渐变穹顶 + 与地平线同色的线性雾（远处物体渐隐融入天际线）
    this.scene.fog = new THREE.Fog(SKY_HORIZON, 260, 1100);
    this.scene.add(createSkyDome(1500));

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
    this.camera.position.set(0, 6, 20);
    this.camera.lookAt(0, 0, 0);

    // 环境光：半球补光 + PMREM 天光（车身金属反射不再死黑；强度与 ACES 重配）
    this.scene.add(new THREE.HemisphereLight(0xbfd9ff, 0x6d7f66, 0.65));
    const env = bakeEnvironment(this.renderer);
    if (env) {
      this.scene.environment = env;
      this.scene.environmentIntensity = 0.5;
    }
    // 太阳：阴影相机纹素对齐跟随（update 与光偏移都吸附网格，消除亚像素抖动）
    this.sunFollower = createSunFollower(this.scene);

    this.scene.add(track.group);
    this.car = buildCar(opts.carColor);
    this.scene.add(this.car.group);
    // 轮子改为场景直属子节点：物理返回的是世界坐标变换，作为车体子节点会双重偏移（曾导致轮子“消失”）
    for (const wheel of this.car.wheels) {
      this.scene.add(wheel);
    }

    this.physics = new CarPhysics();
    this.physics.addGround(track.physics.ground);
    for (const b of track.physics.barriers) {
      this.physics.addGround(b);
      this.physics.markBarrier(b);
    }
    this.physics.onBarrierCollide = (impact) => {
      if (impact < 6) return;
      this.shake = Math.min(0.5, 0.12 + impact * 0.008);
      this.audio.impact(impact);
      this.flashEl.classList.remove('active');
      void this.flashEl.offsetWidth; // 重启动画
      this.flashEl.classList.add('active');
    };

    this.flashEl = document.createElement('div');
    this.flashEl.className = 'collision-flash';
    container.appendChild(this.flashEl);

    const startIdx = findSafeSpawnIndex(track, 0);
    const start = track.points[startIdx];
    const tangent = track.tangents[startIdx].clone();
    tangent.y = 0;
    tangent.normalize();
    const startQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
    this.physics.reset(
      new CANNON.Vec3(start.x, start.y + CHASSIS_SPAWN_HEIGHT, start.z),
      new CANNON.Quaternion(startQuat.x, startQuat.y, startQuat.z, startQuat.w),
    );
    this.car.group.position.set(start.x, start.y + CHASSIS_SPAWN_HEIGHT, start.z);
    this.car.group.quaternion.copy(startQuat);
    this.camera.position.copy(start.clone().sub(tangent.clone().multiplyScalar(8)).add(new THREE.Vector3(0, 3.4, 0)));
    this.camera.lookAt(start.clone().add(tangent.clone().multiplyScalar(4)));

    this.hud = createHUD(container);
    this.touch = createTouchControls(container.querySelector<HTMLElement>('.hud')!);
    if (shouldShowTouchControls()) container.classList.add('touch-mode');
    this.minimap = createMinimapRenderer(this.hud.minimap, track.points, track.roadWidth);
    this.hud.onBack(() => opts.onBack());
    this.hud.onRestart(() => opts.onRestart());
    // 音效：用户手势 context（构造在首页“开始游戏”点击内调用）+ 静音按钮状态
    this.audio.init();
    this.hud.setMuteIcon(this.audio.isMuted());
    this.hud.onToggleMute(() => {
      this.audio.setMuted(!this.audio.isMuted());
      this.hud.setMuteIcon(this.audio.isMuted());
    });
    void this.loadPersonalBest();

    this.onKeyDown = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (!this.finished) {
          this.setPaused(!this.paused);
        }
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    };
    this.onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this.onResize = () => this.resize();
    this.onBlur = () => this.autoPause();
    this.onVisibilityChange = () => {
      if (document.hidden) this.autoPause();
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.resize();

    this.renderer.setAnimationLoop(() => this.tick());
  }

  /** 暂停/恢复的唯一入口：同步物理冻结、暂停遮罩与音频 */
  private setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.hud.showPause(paused);
    this.audio.setPaused(paused);
  }

  /** 失焦/切到后台：清空按键（避免 Alt-Tab 卡键）并自动暂停；回到前台后保持暂停，由空格恢复 */
  private autoPause(): void {
    this.keys.clear();
    this.touch.reset();
    if (!this.finished) this.setPaused(true);
  }

  /** 读取当前赛道榜内个人最佳作为本局基准（旧 id 榜先迁移到稳定键；多圈局读对应圈数榜） */
  private async loadPersonalBest(): Promise<void> {
    const key = trackLeaderboardKey(this.track.meta, this.totalLaps);
    try {
      await migrateLeaderboard(this.track.meta.id, trackLeaderboardKey(this.track.meta));
      const entries = await getLeaderboard(key);
      if (this.disposed) return;
      this.personalBestMs = pickPersonalBestMs(entries, this.opts.playerName);
    } catch {
      // 读取失败时 HUD 保持 “--”，不影响驾驶
    }
  }

  private resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** 读取第一个已连接手柄；环境不支持/被拒绝时返回 null */
  private readGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
    try {
      for (const pad of navigator.getGamepads()) {
        if (pad && pad.connected) return pad;
      }
    } catch {
      // 隐私模式/权限受限环境忽略手柄
    }
    return null;
  }

  private computeInput(state: ReturnType<CarPhysics['getState']>): VehicleInput {
    const intent = mergeIntents(
      intentFromKeys(this.keys),
      this.touch.getIntent(),
      intentFromGamepad(this.readGamepad()),
    );
    return resolveDriveInput(intent, state.forwardSpeed);
  }

  private tick(): void {
    const now = performance.now();
    const rawDt = this.lastFrameAt === null ? 0 : (now - this.lastFrameAt) / 1000;
    this.lastFrameAt = now;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    this.shake = Math.max(0, this.shake - dt * 1.2);
    const running = !this.paused && !this.finished;
    this.elapsedMs = advanceRaceClock(this.elapsedMs, dt * 1000, running);
    let state: ReturnType<CarPhysics['getState']>;

    if (running) {
      const input = this.computeInput(this.physics.getState());
      this.physics.update(input, dt);
      state = this.physics.getState();
      this.audio.update(state.absoluteSpeed, input.throttle, this.physics.getDrifting());
      this.syncVisual(state);
      this.updateRules(state, dt);
    } else {
      state = this.physics.getState();
    }

    // 太阳阴影相机跟随车辆（焦点吸附阴影纹素网格，阴影边缘零亚像素抖动）
    this.sunFocus.set(state.position.x, state.position.y, state.position.z);
    this.sunFollower.update(this.sunFocus);

    this.updateCamera(dt, state);
    this.hud.update({
      speedKmh: state.absoluteSpeed * 3.6,
      elapsedMs: this.elapsedMs,
      timePenaltyMs: this.timePenaltyMs,
      distancePenaltyM: this.distancePenaltyM,
      drift: this.physics.getDrifting(),
      personalBestMs: this.personalBestMs,
      currentLap: this.currentLap,
      totalLaps: this.totalLaps,
      bestLapMs: this.fastestLapMs,
    });
    this.minimap.draw(state.position, Math.atan2(state.forward.x, state.forward.z));
    this.renderer.render(this.scene, this.camera);
  }

  private syncVisual(state: ReturnType<CarPhysics['getState']>): void {
    const p = state.position;
    const q = state.quaternion;
    this.car.group.position.set(p.x, p.y, p.z);
    this.car.group.quaternion.set(q.x, q.y, q.z, q.w);
    for (let i = 0; i < this.car.wheels.length; i++) {
      const t = this.physics.getWheelTransform(i);
      this.car.wheels[i].position.set(t.position.x, t.position.y, t.position.z);
      this.car.wheels[i].quaternion.set(t.quaternion.x, t.quaternion.y, t.quaternion.z, t.quaternion.w);
    }
  }

  private nearestIndex(pos: { x: number; y: number; z: number }): number {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.track.points.length; i++) {
      const p = this.track.points[i];
      const dx = pos.x - p.x;
      const dy = pos.y - p.y;
      const dz = pos.z - p.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  private respawn(reason: 'flip' | 'offtrack' | 'wrongway'): void {
    if (reason === 'flip') this.flips += 1;
    const state = this.physics.getState();
    const idx = findSafeSpawnIndex(this.track, this.nearestIndex(state.position));
    const respawnS = this.track.lengths[idx];
    // 距离惩罚下限 10m：小回退也按 10m 计；实际回退更远时按实际距离累加。
    this.distancePenaltyM += respawnDistancePenaltyM(this.lastS, respawnS);
    this.timePenaltyMs += TIME_PENALTY_MS;

    const p = this.track.points[idx];
    const tangent = this.track.tangents[idx].clone();
    tangent.y = 0;
    tangent.normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
    this.physics.reset(
      new CANNON.Vec3(p.x, p.y + CHASSIS_SPAWN_HEIGHT, p.z),
      new CANNON.Quaternion(quat.x, quat.y, quat.z, quat.w),
    );
    this.lastS = respawnS;
    this.offTrackTimer = 0;
    this.flipTimer = 0;
  }

  private updateRules(state: ReturnType<CarPhysics['getState']>, dt: number): void {
    const dtMs = dt * 1000;
    const pos = state.position;
    const idx = this.nearestIndex(pos);
    const p = this.track.points[idx];
    const s = this.track.lengths[idx];
    const halfWidth = this.track.halfWidths[idx];

    // 脱轨判定（水平距离）
    const dx = pos.x - p.x;
    const dz = pos.z - p.z;
    const horizontalDist = Math.hypot(dx, dz);
    if (horizontalDist > halfWidth + OFFTRACK_MARGIN) {
      this.offTrackTimer += dtMs;
    } else {
      this.offTrackTimer = 0;
    }
    if (this.offTrackTimer > OFFTRACK_HOLD_MS) {
      this.respawn('offtrack');
      return;
    }

    // 翻车判定（车身上向量偏离竖直）
    const angleDeg = (Math.acos(Math.min(1, Math.max(-1, state.up.y))) * 180) / Math.PI;
    if (angleDeg > FLIP_ANGLE_DEG) {
      this.flipTimer += dtMs;
    } else {
      this.flipTimer = 0;
    }
    if (this.flipTimer > FLIP_HOLD_MS) {
      this.respawn('flip');
      return;
    }

    // 坠落兜底
    if (pos.y < -8) {
      this.respawn('offtrack');
      return;
    }

    // 逆行检测：只有“车头朝后且沿车头方向前进”才算逆行；倒车不受影响，持续 3s → 警告并重生
    const tangent = this.track.tangents[idx];
    if (isWrongWay(state.forward, tangent, state.forwardSpeed)) {
      this.wrongWayTime += dtMs;
    } else {
      this.wrongWayTime = 0;
    }
    this.hud.showWrongWay(this.wrongWayTime > 0);
    if (this.wrongWayTime > WRONG_WAY_HOLD_MS) {
      this.wrongWayTime = 0;
      this.respawn('wrongway');
      return;
    }

    // 进度与冲线（判断必须基于上一帧的 lastS）
    const progress = updateLapProgress(s, this.lastS, this.track.totalLength, this.completedDistance);
    this.completedDistance = progress.completedDistance;
    this.lastS = s;
    if (isLapComplete(progress.crossedLine, this.completedDistance, this.track.totalLength)) {
      this.completeLap();
    }
  }

  /** 冲线计圈：记录本圈用时；未跑完总圈数则重置本圈累计距离继续下一圈，否则结算 */
  private completeLap(): void {
    this.lapTimesMs.push(lapDurationMs(this.elapsedMs, this.lapStartMs));
    this.lapStartMs = this.elapsedMs;
    this.fastestLapMs = bestLapMs(this.lapTimesMs);
    if (this.lapTimesMs.length >= this.totalLaps) {
      this.finish();
      return;
    }
    this.currentLap = this.lapTimesMs.length + 1;
    this.completedDistance = 0;
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    const lapTimeMs = finalLapTimeMs(this.elapsedMs, this.timePenaltyMs, this.distancePenaltyM);
    const timePenaltyMs = this.timePenaltyMs;
    const distancePenaltyM = this.distancePenaltyM;
    const leaderboardKey = trackLeaderboardKey(this.track.meta, this.totalLaps);
    this.audio.setPaused(true);
    void migrateLeaderboard(this.track.meta.id, leaderboardKey)
      .then(() =>
        addLeaderboardEntry({
          trackId: leaderboardKey,
          playerName: this.opts.playerName,
          lapTimeMs,
          timePenaltyMs,
          distancePenaltyM,
          flips: this.flips,
          date: Date.now(),
          laps: this.totalLaps,
          bestLapMs: this.fastestLapMs,
        }),
      )
      .then((update) => {
        if (this.disposed) return;
        this.hud.showResult({
          lapTimeMs,
          timePenaltyMs,
          distancePenaltyM,
          saved: true,
          rank: update.rank,
          total: update.entries.length,
          isNewBest: update.isNewBest,
          previousBestMs: update.previousBestMs,
          laps: this.totalLaps,
          bestLapMs: this.fastestLapMs,
        });
      })
      .catch(() => {
        if (this.disposed) return;
        // 写入失败（如 IndexedDB 不可用）：仍展示成绩，明确提示未保存
        this.hud.showResult({
          lapTimeMs,
          timePenaltyMs,
          distancePenaltyM,
          saved: false,
          rank: 0,
          total: 0,
          isNewBest: false,
          laps: this.totalLaps,
          bestLapMs: this.fastestLapMs,
        });
      });
  }

  private updateCamera(dt: number, state: ReturnType<CarPhysics['getState']>): void {
    const pos = new THREE.Vector3(state.position.x, state.position.y, state.position.z);
    const forward = new THREE.Vector3(state.forward.x, state.forward.y, state.forward.z);
    // 相机更低更近，清晰看到前轮转向状态
    const desired = pos.clone().sub(forward.clone().multiplyScalar(7.6)).add(new THREE.Vector3(0, 2.65, 0));
    if (this.shake > 0) {
      desired.x += (Math.random() - 0.5) * this.shake;
      desired.y += (Math.random() - 0.5) * this.shake;
      desired.z += (Math.random() - 0.5) * this.shake;
    }
    this.camera.position.lerp(desired, Math.min(1, 5 * dt));
    this.camera.lookAt(pos.clone().add(forward.clone().multiplyScalar(4)));
  }

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.touch.dispose();
    this.container.classList.remove('touch-mode');
    this.physics.dispose();
    this.audio.dispose();
    this.sunFollower.dispose();
    disposeObject3D(this.scene);
    this.scene.environment?.dispose();
    this.scene.environment = null;
    this.renderer.dispose();
    this.container.innerHTML = '';
  }
}
