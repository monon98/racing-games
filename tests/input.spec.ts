import { describe, it } from 'vitest';
import {
  EMPTY_INTENT,
  intentFromGamepad,
  intentFromKeys,
  mergeIntents,
  resolveDriveInput,
  type GamepadLike,
} from '../src/game/input';
import { check } from './helpers';

function makePad(
  axes: number[],
  pressed: number[] = [],
  values: Record<number, number> = {},
): GamepadLike {
  const buttons = Array.from({ length: 17 }, (_, i) => ({
    pressed: pressed.includes(i),
    value: values[i] ?? 0,
  }));
  return { axes, buttons };
}

describe('keyboard drive intent', () => {
  it('maps WASD and arrow keys and ignores unrelated keys', () => {
    const wasd = intentFromKeys(new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']));
    check('WASD maps all four directions', wasd.forward && wasd.back && wasd.left && wasd.right);
    const arrows = intentFromKeys(new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']));
    check('arrow keys map all four directions', arrows.forward && arrows.back && arrows.left && arrows.right);
    const none = intentFromKeys(new Set(['Space', 'KeyQ']));
    check('unrelated keys produce no intent', !none.forward && !none.back && !none.left && !none.right);
    const forwardOnly = intentFromKeys(new Set(['KeyW']));
    check(
      'single key only sets its direction',
      forwardOnly.forward && !forwardOnly.back && !forwardOnly.left && !forwardOnly.right,
    );
  });
});

describe('gamepad drive intent', () => {
  it('returns an empty intent when no pad is connected', () => {
    const fromNull = intentFromGamepad(null);
    const fromUndefined = intentFromGamepad(undefined);
    for (const intent of [fromNull, fromUndefined]) {
      check('no pad has no directions', !intent.forward && !intent.back && !intent.left && !intent.right);
    }
  });

  it('maps left stick with deadzone and dpad to steering', () => {
    const withinDeadzone = intentFromGamepad(makePad([0.1, 0]));
    check('small stick movement is ignored', !withinDeadzone.left && !withinDeadzone.right);
    const left = intentFromGamepad(makePad([-0.5, 0]));
    check('negative stick X steers left', left.left && !left.right);
    const right = intentFromGamepad(makePad([0.5, 0]));
    check('positive stick X steers right', right.right && !right.left);
    const customDeadzone = intentFromGamepad(makePad([-0.3, 0]), 0.4);
    check('custom deadzone applies', !customDeadzone.left);
    const dpadLeft = intentFromGamepad(makePad([0, 0], [14]));
    const dpadRight = intentFromGamepad(makePad([0, 0], [15]));
    check('dpad left/right steer', dpadLeft.left && dpadRight.right);
  });

  it('maps triggers, face buttons and dpad to throttle and brake', () => {
    const rt = intentFromGamepad(makePad([0, 0], [7]));
    const a = intentFromGamepad(makePad([0, 0], [0]));
    const dpadUp = intentFromGamepad(makePad([0, 0], [12]));
    check('RT / A / dpad-up mean forward', rt.forward && a.forward && dpadUp.forward);
    const lt = intentFromGamepad(makePad([0, 0], [6]));
    const b = intentFromGamepad(makePad([0, 0], [1]));
    const dpadDown = intentFromGamepad(makePad([0, 0], [13]));
    check('LT / B / dpad-down mean back', lt.back && b.back && dpadDown.back);
    const analogTrigger = intentFromGamepad(makePad([0, 0], [], { 7: 0.6 }));
    check('analog trigger value above deadzone counts as pressed', analogTrigger.forward);
    const lowTrigger = intentFromGamepad(makePad([0, 0], [], { 7: 0.1 }));
    check('analog trigger value within deadzone is ignored', !lowTrigger.forward);
  });
});

describe('merging drive intents', () => {
  it('ORs directions and leaves inputs untouched', () => {
    const keyboard: typeof EMPTY_INTENT = { forward: true, back: false, left: false, right: false };
    const pad = intentFromGamepad(makePad([-0.8, 0]));
    const before = JSON.stringify(keyboard);
    const merged = mergeIntents(keyboard, pad);
    check('directions combine across sources', merged.forward && merged.left && !merged.back && !merged.right);
    check('merge does not mutate inputs', JSON.stringify(keyboard) === before);
    const empty = mergeIntents();
    check('no sources yields empty intent', !empty.forward && !empty.back && !empty.left && !empty.right);
  });
});

describe('drive input resolution', () => {
  it('follows existing throttle, brake and steering semantics', () => {
    const forward = resolveDriveInput({ ...EMPTY_INTENT, forward: true }, 20);
    check('forward sets full throttle', forward.throttle === 1 && forward.brake === 0 && forward.steering === 0);
    const forwardAndBack = resolveDriveInput({ ...EMPTY_INTENT, forward: true, back: true }, 20);
    check('forward wins over back', forwardAndBack.throttle === 1 && forwardAndBack.brake === 0);
    const brake = resolveDriveInput({ ...EMPTY_INTENT, back: true }, 2);
    check('back at speed above 1m/s brakes', brake.brake === 1 && brake.throttle === 0);
    const reverse = resolveDriveInput({ ...EMPTY_INTENT, back: true }, 1);
    check('back at or below 1m/s reverses with -0.55 throttle', reverse.throttle === -0.55 && reverse.brake === 0);
    const slowReverse = resolveDriveInput({ ...EMPTY_INTENT, back: true }, 0);
    check('back from rest reverses', slowReverse.throttle === -0.55 && slowReverse.brake === 0);
  });

  it('maps steering left-positive and cancels opposite directions', () => {
    const left = resolveDriveInput({ ...EMPTY_INTENT, left: true }, 10);
    const right = resolveDriveInput({ ...EMPTY_INTENT, right: true }, 10);
    const both = resolveDriveInput({ ...EMPTY_INTENT, left: true, right: true }, 10);
    check('left is +1 and right is -1', left.steering === 1 && right.steering === -1);
    check('left plus right cancels', both.steering === 0);
    const diagonal = resolveDriveInput({ ...EMPTY_INTENT, forward: true, left: true }, 10);
    check('throttle and steering combine', diagonal.throttle === 1 && diagonal.steering === 1 && diagonal.brake === 0);
    const idle = resolveDriveInput(EMPTY_INTENT, 10);
    check('no intent produces zero input', idle.throttle === 0 && idle.brake === 0 && idle.steering === 0);
  });
});
