import type { DriveIntent } from '../game/input';

type TouchAction = 'forward' | 'back' | 'left' | 'right';

export interface TouchControls {
  /** 当前按下的触屏方向（每帧读取） */
  getIntent(): DriveIntent;
  /** 清空所有按下状态（失焦/暂停时与键盘清键一致） */
  reset(): void;
  dispose(): void;
}

const ACTIONS: TouchAction[] = ['forward', 'back', 'left', 'right'];

/** 触屏/触控设备才显示虚拟按键（存在触点或粗指针）；桌面键鼠不显示 */
export function shouldShowTouchControls(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

/**
 * 游戏页触屏虚拟按键：左侧转向（◀ ▶），右侧刹车/油门。
 * 用 Pointer Events + pointer capture 支持多指同时按（如油门 + 左转）。
 * 根节点由调用方放进游戏容器内（.hud 内），无触控设备时带 hidden 类。
 */
export function createTouchControls(parent: HTMLElement): TouchControls {
  const root = document.createElement('div');
  root.className = 'touch-controls';
  if (!shouldShowTouchControls()) root.classList.add('hidden');
  root.innerHTML = `
    <div class="touch-cluster touch-steer">
      <button class="touch-btn" data-touch="left" aria-label="左转">◀</button>
      <button class="touch-btn" data-touch="right" aria-label="右转">▶</button>
    </div>
    <div class="touch-cluster touch-pedals">
      <button class="touch-btn touch-brake" data-touch="back" aria-label="刹车/倒车">刹车</button>
      <button class="touch-btn touch-gas" data-touch="forward" aria-label="油门">油门</button>
    </div>
  `;
  parent.appendChild(root);

  const pressed: Record<TouchAction, Set<number>> = {
    forward: new Set(),
    back: new Set(),
    left: new Set(),
    right: new Set(),
  };
  const cleanups: Array<() => void> = [];

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-touch]')) {
    const action = btn.dataset.touch as TouchAction;
    const down = (e: PointerEvent): void => {
      e.preventDefault();
      pressed[action].add(e.pointerId);
      btn.classList.add('active');
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // 合成事件或指针已释放时忽略
      }
    };
    const up = (e: PointerEvent): void => {
      pressed[action].delete(e.pointerId);
      if (pressed[action].size === 0) btn.classList.remove('active');
    };
    const menu = (e: Event): void => e.preventDefault();
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('contextmenu', menu);
    cleanups.push(() => {
      btn.removeEventListener('pointerdown', down);
      btn.removeEventListener('pointerup', up);
      btn.removeEventListener('pointercancel', up);
      btn.removeEventListener('lostpointercapture', up);
      btn.removeEventListener('contextmenu', menu);
    });
  }

  const reset = (): void => {
    for (const action of ACTIONS) pressed[action].clear();
    root.querySelectorAll('.touch-btn.active').forEach((el) => el.classList.remove('active'));
  };

  return {
    getIntent() {
      return {
        forward: pressed.forward.size > 0,
        back: pressed.back.size > 0,
        left: pressed.left.size > 0,
        right: pressed.right.size > 0,
      };
    },
    reset,
    dispose() {
      for (const cleanup of cleanups) cleanup();
      root.remove();
    },
  };
}
