import type { VehicleInput } from '../physics/vehicle';

/** 与设备无关的驾驶意图：键盘 / 触屏 / 手柄都先归一化为四个方向 */
export interface DriveIntent {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
}

export const EMPTY_INTENT: DriveIntent = { forward: false, back: false, left: false, right: false };

/** 键盘按键集合 → 驾驶意图（WASD / 方向键） */
export function intentFromKeys(keys: ReadonlySet<string>): DriveIntent {
  return {
    forward: keys.has('KeyW') || keys.has('ArrowUp'),
    back: keys.has('KeyS') || keys.has('ArrowDown'),
    left: keys.has('KeyA') || keys.has('ArrowLeft'),
    right: keys.has('KeyD') || keys.has('ArrowRight'),
  };
}

export interface GamepadButtonLike {
  pressed: boolean;
  value?: number;
}

export interface GamepadLike {
  axes: ArrayLike<number>;
  buttons: ArrayLike<GamepadButtonLike | undefined>;
}

/** 手柄死区：摇杆/扳机模拟量超过该值才算按下（标准按键按下即 pressed） */
export const GAMEPAD_DEADZONE = 0.2;

function buttonDown(buttons: ArrayLike<GamepadButtonLike | undefined>, index: number, deadzone: number): boolean {
  const button = buttons[index];
  if (!button) return false;
  return button.pressed || (button.value ?? 0) > deadzone;
}

/**
 * 标准手柄映射（Gamepad API "standard" mapping）：
 * - 左摇杆 X 轴转向（带死区），十字键左右（14/15）亦可转向；
 * - RT(7) / A(0) / 十字键上(12) → 前进；
 * - LT(6) / B(1) / 十字键下(13) → 后退（速度高时由 resolveDriveInput 变成刹车）。
 */
export function intentFromGamepad(pad: GamepadLike | null | undefined, deadzone = GAMEPAD_DEADZONE): DriveIntent {
  if (!pad) return { ...EMPTY_INTENT };
  const axisX = pad.axes[0] ?? 0;
  const buttons = pad.buttons ?? [];
  return {
    forward:
      buttonDown(buttons, 7, deadzone) || buttonDown(buttons, 0, deadzone) || buttonDown(buttons, 12, deadzone),
    back: buttonDown(buttons, 6, deadzone) || buttonDown(buttons, 1, deadzone) || buttonDown(buttons, 13, deadzone),
    left: axisX < -deadzone || buttonDown(buttons, 14, deadzone),
    right: axisX > deadzone || buttonDown(buttons, 15, deadzone),
  };
}

/** 合并多个输入源：任一来源按下即生效（不修改入参） */
export function mergeIntents(...intents: DriveIntent[]): DriveIntent {
  const merged: DriveIntent = { ...EMPTY_INTENT };
  for (const intent of intents) {
    merged.forward = merged.forward || intent.forward;
    merged.back = merged.back || intent.back;
    merged.left = merged.left || intent.left;
    merged.right = merged.right || intent.right;
  }
  return merged;
}

/**
 * 驾驶意图 → 物理输入，沿用既有键位语义：
 * - 前进优先；后退在前进速度 >1m/s 时是刹车，否则是倒车油门（-0.55）；
 * - 左右同按相互抵消；左为正（与 Game 既有“左键 +1”约定一致）。
 */
export function resolveDriveInput(intent: DriveIntent, forwardSpeed: number): VehicleInput {
  let throttle = 0;
  let brake = 0;
  if (intent.forward) throttle = 1;
  else if (intent.back) {
    if (forwardSpeed > 1) brake = 1;
    else throttle = -0.55;
  }
  const steering = (intent.left ? 1 : 0) - (intent.right ? 1 : 0);
  return { throttle, brake, steering };
}
