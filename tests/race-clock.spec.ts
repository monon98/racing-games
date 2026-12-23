import { describe, it } from 'vitest';
import { advanceRaceClock, finalLapTimeMs } from '../src/game/raceClock';
import { DISTANCE_PENALTY_SEC_PER_M, TIME_PENALTY_MS } from '../src/config';
import { check } from './helpers';

describe('race clock', () => {
  it('accumulates only while running and ignores non-positive deltas', () => {
    check('running frame adds delta', advanceRaceClock(1000, 16, true) === 1016);
    check('paused frame stays frozen', advanceRaceClock(1000, 16, false) === 1000);
    check('finished frame stays frozen', advanceRaceClock(1000, 0, false) === 1000);
    check('zero delta is a no-op', advanceRaceClock(1000, 0, true) === 1000);
    check('negative delta is ignored', advanceRaceClock(1000, -50, true) === 1000);
    check('NaN delta is ignored', advanceRaceClock(1000, Number.NaN, true) === 1000);
    check('sub-millisecond delta accumulates', advanceRaceClock(0, 0.5, true) === 0.5);
  });

  it('freezes elapsed time across pause/resume cycles', () => {
    let elapsed = 0;
    // 跑 10 帧
    for (let i = 0; i < 10; i++) elapsed = advanceRaceClock(elapsed, 20, true);
    check('10 running frames accumulate 200ms', elapsed === 200, String(elapsed));
    // 暂停 5 帧：保持不变
    for (let i = 0; i < 5; i++) elapsed = advanceRaceClock(elapsed, 1000, false);
    check('paused frames do not advance', elapsed === 200, String(elapsed));
    // 恢复 3 帧
    for (let i = 0; i < 3; i++) elapsed = advanceRaceClock(elapsed, 20, true);
    check('resumed frames continue', elapsed === 260, String(elapsed));
  });
});

describe('final lap time', () => {
  it('adds time and distance penalties to elapsed time', () => {
    check('no penalties equals elapsed', finalLapTimeMs(90000, 0, 0) === 90000);
    check(
      'time penalty is added directly',
      finalLapTimeMs(90000, TIME_PENALTY_MS, 0) === 93000,
      String(finalLapTimeMs(90000, TIME_PENALTY_MS, 0)),
    );
    const distancePenalty = 10 * DISTANCE_PENALTY_SEC_PER_M * 1000;
    check('distance penalty converts to ms at 0.1s/m', distancePenalty === 1000, String(distancePenalty));
    check('all penalties sum into lap time', finalLapTimeMs(90000, 3000, 10) === 94000);
    check('large penalties accumulate without cap', finalLapTimeMs(60000, 3000, 123.4) === 60000 + 3000 + 12340);
  });
});
