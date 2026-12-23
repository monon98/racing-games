import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAR } from '../config';
import { buildCar } from '../car/createCar';
import { CHASSIS_SPAWN_HEIGHT } from '../physics/vehicle';
import type { BuiltTrack } from '../track/generator';
import { disposeObject3D } from '../render/dispose';
import { applyColorPipeline, bakeEnvironment, createSkyDome, createSunFollower, type SunFollower } from '../render/lighting';

export interface TrackPreviewOptions {
  /** 自由镜头：OrbitControls（拖动旋转/右键平移/滚轮缩放）；默认 false = 环绕慢转 */
  freeCamera?: boolean;
  /** 初始视角：'car' 聚焦赛车，'scene' 看整个赛道；默认 'car' */
  initialView?: 'car' | 'scene';
}

export type PreviewView = 'car' | 'scene';

/** 赛道/赛车 3D 预览：默认环绕相机缓慢旋转，也可开启自由镜头；支持赛车/整个场景快速切换 */
export class TrackPreview {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  /** 上一帧时间戳（performance.now()）；null 表示首帧，dt 取 0 */
  private lastFrameAt: number | null = null;
  private track: BuiltTrack;
  private carColor: string;
  private carGroup: THREE.Group | null = null;
  private center = new THREE.Vector3(0, 0, 0);
  private radius = 180;
  private height = 120;
  private angle = 0;
  private readonly onResize: () => void;
  private readonly freeCamera: boolean;
  private controls: OrbitControls | null = null;
  private viewMode: PreviewView;
  private readonly sunFollower: SunFollower;

  constructor(container: HTMLElement, track: BuiltTrack, carColor: string, options: TrackPreviewOptions = {}) {
    this.container = container;
    this.track = track;
    this.carColor = carColor;
    this.freeCamera = options.freeCamera ?? false;
    this.viewMode = options.initialView ?? 'car';

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    // 与游戏页同一渲染管线：ACES 色管 + 天空穹顶 + 天光反射 + 纹素对齐阴影
    applyColorPipeline(this.renderer);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.className = 'preview-canvas';

    this.scene.add(createSkyDome(1500));
    this.scene.add(new THREE.HemisphereLight(0xbfd9ff, 0x6d7f66, 0.65));
    const env = bakeEnvironment(this.renderer);
    if (env) {
      this.scene.environment = env;
      this.scene.environmentIntensity = 0.5;
    }
    this.sunFollower = createSunFollower(this.scene);

    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 3000);
    this.scene.add(this.track.group);
    this.rebuildCar();
    this.frameCamera();
    if (this.freeCamera) {
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.target.copy(this.center.clone().add(new THREE.Vector3(0, 1, 0)));
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.minDistance = 5;
      this.controls.maxDistance = 900;
      this.controls.maxPolarAngle = Math.PI * 0.49;
      this.controls.update();
    }
    this.resize();

    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.renderer.setAnimationLoop(() => this.tick());
  }

  setTrack(track: BuiltTrack): void {
    if (this.track.group !== track.group) {
      this.scene.remove(this.track.group);
      disposeObject3D(this.track.group);
      this.scene.add(track.group);
    }
    this.track = track;
    this.rebuildCar();
    this.frameCamera();
    if (this.controls) {
      this.controls.target.copy(this.center.clone().add(new THREE.Vector3(0, 1, 0)));
      this.controls.update();
    }
    this.resize();
  }

  setColor(color: string): void {
    this.carColor = color;
    this.rebuildCar();
  }

  /** 快速切换视角：'car' 聚焦赛车，'scene' 看整个赛道 */
  setView(view: PreviewView): void {
    if (this.viewMode === view) return;
    this.viewMode = view;
    this.frameCamera();
    if (this.controls) {
      this.controls.target.copy(this.center.clone().add(new THREE.Vector3(0, 1, 0)));
      this.controls.update();
    }
  }

  private rebuildCar(): void {
    if (this.carGroup) {
      this.scene.remove(this.carGroup);
      disposeObject3D(this.carGroup);
    }
    const car = buildCar(this.carColor);
    this.carGroup = car.group;
    const start = this.track.points[0];
    const tangent = this.track.tangents[0].clone();
    tangent.y = 0;
    tangent.normalize();
    this.carGroup.position.set(start.x, start.y + CHASSIS_SPAWN_HEIGHT, start.z);
    this.carGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
    // 静态预览没有物理同步：把轮子放到贴地位置（轮心 = 车体原点高度 - 轮半径），
    // 否则轮子会悬在车身上方，看起来“四轮朝天”
    const wheelLocalY = CAR.wheelRadius - CHASSIS_SPAWN_HEIGHT;
    for (const wheel of car.wheels) {
      wheel.position.y = wheelLocalY;
    }
    this.scene.add(this.carGroup);
  }

  private frameCamera(): void {
    if (this.viewMode === 'scene') {
      // 整个赛道俯视取景：按包围盒自适应距离
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of this.track.points) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minZ = Math.min(minZ, p.z);
        maxZ = Math.max(maxZ, p.z);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
      this.center.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
      const size = Math.max(maxX - minX, maxZ - minZ, 200);
      this.radius = size * 0.95;
      this.height = this.radius * 0.6;
    } else {
      // 以赛车为中心取景（首页背景预览同款）：车体清晰可见，周围赛道弧线入画
      const car = this.track.points[0];
      this.center.set(car.x, car.y, car.z);
      this.radius = 26;
      this.height = 16;
    }
    // 太阳焦点跟随取景中心：近景窄视锥（阴影更细），全景按包围盒自适应宽视锥
    this.sunFollower.update(this.center, this.viewMode === 'car' ? 110 : Math.max(400, this.radius * 1.6 + 80));
    if (this.freeCamera && this.viewMode === 'car') {
      // 自由镜头下从车头方向观察赛车，避免初始视角看到车尾（“倒着”）
      const t = this.track.tangents[0];
      const fwd = new THREE.Vector3(t.x, 0, t.z);
      if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1);
      else fwd.normalize();
      this.camera.position.set(
        this.center.x + fwd.x * this.radius,
        this.center.y + this.height,
        this.center.z + fwd.z * this.radius,
      );
    } else {
      this.camera.position.set(
        this.center.x + Math.sin(this.angle) * this.radius,
        this.center.y + this.height,
        this.center.z + Math.cos(this.angle) * this.radius,
      );
    }
    this.camera.lookAt(this.center.clone().add(new THREE.Vector3(0, 1, 0)));
  }

  private tick(): void {
    const now = performance.now();
    const rawDt = this.lastFrameAt === null ? 0 : (now - this.lastFrameAt) / 1000;
    this.lastFrameAt = now;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    if (this.controls) {
      this.controls.update();
    } else {
      this.angle += dt * 0.07;
      this.frameCamera();
    }
    this.renderer.render(this.scene, this.camera);
  }

  private resize(): void {
    const w = this.container.clientWidth || 300;
    const h = this.container.clientHeight || 260;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.controls?.dispose();
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.onResize);
    this.sunFollower.dispose();
    disposeObject3D(this.scene);
    this.scene.environment?.dispose();
    this.scene.environment = null;
    this.renderer.dispose();
    this.container.innerHTML = '';
  }
}
